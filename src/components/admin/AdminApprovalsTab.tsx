import React, { useState } from 'react';
import {
  UserCheck,
  Edit,
  RotateCcw,
  AlertTriangle,
  IndianRupee,
  Calendar,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  ShieldCheck,
  Eye,
  Package,
  FileText,
  Tag,
  Sliders,
  Layers,
  Clock,
  Send,
  MapPin,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { CentralApprovalRequestType, CentralApprovalRuleItem, Order, Retailer, UserRole } from '../../types';
import { SafeImage } from '../common/SafeImage';

type ApprovalSubTab =
  | 'CENTRAL_QUEUE'
  | 'APPROVAL_RULES'
  | 'RETAILERS'
  | 'EDITS'
  | 'PACKING'
  | 'BILL_CORRECTIONS'
  | 'PAYMENT_CORRECTIONS'
  | 'PRODUCT_CHANGES'
  | 'RETURNS'
  | 'ORDERS'
  | 'CREDIT_APPROVALS'
  | 'PAYMENTS'
  | 'CLOSINGS'
  | 'DESIGN_PROFILE_REQUESTS'
  | 'PROMO_NOTICES';

const ALL_APPROVAL_CATEGORIES: Array<{ key: CentralApprovalRequestType; label: string }> = [
  { key: 'RETAILER_REGISTRATION', label: 'New Shopkeeper Registration' },
  { key: 'EMPLOYEE_CREATION', label: 'Employee Account Creation' },
  { key: 'ROLE_CHANGE', label: 'Employee Role Change' },
  { key: 'PERMISSION_CHANGE', label: 'Employee Permission Change' },
  { key: 'PRODUCT_CREATE', label: 'New Product Creation' },
  { key: 'PRODUCT_EDIT_PRICE', label: 'Product / Price Change' },
  { key: 'PRODUCT_DEACTIVATE', label: 'Product Deactivate / Archive' },
  { key: 'SHOPKEEPER_PROFILE', label: 'Shopkeeper Profile Change' },
  { key: 'KYC_VERIFICATION', label: 'KYC Verification' },
  { key: 'ORDER_CORRECTION', label: 'Order Edit / Correction' },
  { key: 'ORDER_UNLOCK', label: 'Locked Order Unlock' },
  { key: 'PACKING_SHORTAGE_EXTRA', label: 'Packer Shortage / Extra Item' },
  { key: 'DELIVERY_REASSIGN', label: 'Delivery Boy Reassign' },
  { key: 'PARTIAL_FAILED_DELIVERY', label: 'Partial / Failed Delivery' },
  { key: 'PAYMENT_VERIFICATION', label: 'Payment Verification' },
  { key: 'EXPENSE_APPROVAL', label: 'Employee Expense / TA Claim' },
  { key: 'CASH_CLOSING_VERIFICATION', label: 'Cash Closing Verification' },
  { key: 'SCHEME_APPROVAL', label: 'Scheme Apply / Publish' },
  { key: 'WEBSITE_PUBLISH', label: 'Website / Banner Publish' },
  { key: 'CATALOGUE_PUBLISH', label: 'Catalogue PDF Publish' },
  { key: 'REFUND_REVERSAL', label: 'Refund / Payment Reversal' },
  { key: 'SPECIAL_EXCEPTION', label: 'Special Exception Request' },
];

interface AdminApprovalsTabProps {
  initialSubTab?: ApprovalSubTab;
  onViewOrderInvoice: (order: Order) => void;
}

export const AdminApprovalsTab: React.FC<AdminApprovalsTabProps> = ({
  initialSubTab = 'CENTRAL_QUEUE',
  onViewOrderInvoice,
}) => {
  const {
    currentUser,
    users,
    retailers,
    beats,
    villages,
    returns,
    orders,
    payments,
    dayClosings,
    packingRequests,
    billCorrections,
    paymentCorrections,
    productChangeRequests,
    creditApprovalRequests,
    genericApprovalRequests,
    approvalRules,
    approveShopkeeper,
    rejectShopkeeper,
    approveAllPendingRetailers,
    approveProfileEdit,
    rejectProfileEdit,
    approveReturn,
    rejectReturn,
    approveOrder,
    rejectOrder,
    approvePayment,
    rejectPayment,
    verifyDayClosing,
    resolvePackingRequest,
    resolveBillCorrection,
    resolvePaymentCorrection,
    resolveProductChangeRequest,
    resolveCreditApproval,
    profileUpdateRequests,
    targetedAnnouncements,
    reviewProfileUpdateRequest,
    reviewPromoContent,
    createCentralApproval,
    actOnCentralApproval,
    updateApprovalRules,
  } = useApp();

  const [selectedSubTab, setSelectedSubTab] = useState<ApprovalSubTab>(initialSubTab);

  // Central Approval Filters & Action State
  const [catFilter, setCatFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'PENDING_ONLY' | 'ALL'>('PENDING_ONLY');
  const [centralRemarkMap, setCentralRemarkMap] = useState<Record<string, string>>({});
  const [centralAssigneeMap, setCentralAssigneeMap] = useState<Record<string, string>>({});
  const [centralNotice, setCentralNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [showNewExceptionModal, setShowNewExceptionModal] = useState(false);
  const [newReqForm, setNewReqForm] = useState({
    requestType: 'SPECIAL_EXCEPTION' as CentralApprovalRequestType,
    title: '',
    reason: '',
    priority: 'NORMAL' as 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT',
    relatedLabel: '',
  });
  const [rulesDraft, setRulesDraft] = useState<CentralApprovalRuleItem[]>(
    () => approvalRules?.rules || []
  );
  const [blockSelfApproval, setBlockSelfApproval] = useState<boolean>(
    approvalRules?.blockSelfApproval !== false
  );
  const [savingRules, setSavingRules] = useState(false);

  const [assignVillageMap, setAssignVillageMap] = useState<Record<string, string>>({});
  const [assignReviewNoteMap, setAssignReviewNoteMap] = useState<Record<string, string>>({});
  const [assignCreditMap, setAssignCreditMap] = useState<Record<string, number>>({});
  const [assignPassMap, setAssignPassMap] = useState<Record<string, string>>({});
  const [rejectTargetRetailer, setRejectTargetRetailer] = useState<Retailer | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');
  const [packReviewNoteMap, setPackReviewNoteMap] = useState<Record<string, string>>({});
  const [packConsentMap, setPackConsentMap] = useState<Record<string, boolean>>({});
  const [adminNoteMap, setAdminNoteMap] = useState<Record<string, string>>({});

  const [approvedNotice, setApprovedNotice] = useState<{
    shopName: string;
    ownerName: string;
    phone: string;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);
  const [bulkSuccessMsg, setBulkSuccessMsg] = useState<string | null>(null);

  // Approval Queues
  const pendingRetailers = retailers.filter(r => r.status === 'PENDING_APPROVAL');
  const pendingEdits = retailers.filter(r => r.pendingEditRequest !== undefined);
  const pendingReturns = returns.filter(r => r.status === 'PENDING_APPROVAL');
  const pendingOrders = orders.filter(
    o => o.isEmergency && (o.status === 'PENDING_PACKING' || o.status === 'PENDING_BILLING' || o.status === 'PACKED')
  );
  const pendingPayments = payments.filter(p => p.status === 'PENDING_APPROVAL');
  const pendingClosings = dayClosings.filter(c => c.status !== 'VERIFIED_BY_ADMIN');
  const pendingPackingReqs = packingRequests.filter(r => r.status === 'PENDING');
  const pendingBillCorrections = billCorrections.filter(c => c.status === 'PENDING');
  const pendingPaymentCorrections = paymentCorrections.filter(c => c.status === 'PENDING');
  const pendingProductChanges = productChangeRequests.filter(c => c.status === 'PENDING');
  const pendingCreditApprovals = creditApprovalRequests.filter(c => c.status === 'PENDING');
  const pendingProfileRequests = profileUpdateRequests.filter(r => r.status === 'PENDING');
  const pendingPromoNotices = targetedAnnouncements.filter(a => a.approvalStatus === 'PENDING_APPROVAL');

  const pendingCentralReqs = genericApprovalRequests.filter(
    (g) => g.status === 'PENDING' || g.status === 'UNDER_REVIEW' || g.status === 'CORRECTION_REQUESTED'
  );

  const totalPending =
    pendingCentralReqs.length +
    pendingRetailers.length +
    pendingEdits.length +
    pendingPackingReqs.length +
    pendingBillCorrections.length +
    pendingPaymentCorrections.length +
    pendingProductChanges.length +
    pendingCreditApprovals.length +
    pendingReturns.length +
    pendingOrders.length +
    pendingPayments.length +
    pendingClosings.length +
    pendingProfileRequests.length +
    pendingPromoNotices.length;

  const handleApproveRetailer = async (r: Retailer) => {
    const matchedVillage =
      villages.find((v) => v.id === (assignVillageMap[r.id] || r.villageId)) ||
      villages.find((v) => v.name.toLowerCase() === (r.village || '').toLowerCase());
    const credit = assignCreditMap[r.id] !== undefined ? assignCreditMap[r.id] : 25000;
    const pass = assignPassMap[r.id] || r.loginPassword || 'monika123';
    const reviewNote = (assignReviewNoteMap[r.id] || '').trim() || undefined;
    const creds = await approveShopkeeper(
      r.id,
      r.beatId || undefined,
      credit,
      pass,
      undefined,
      undefined,
      {
        villageId: matchedVillage?.id,
        reviewNote,
      }
    );
    if (creds) {
      setApprovedNotice(creds);
      setCopiedCreds(false);
    }
  };

  const handleBulkApproveRetailers = async () => {
    const count = await approveAllPendingRetailers();
    if (count > 0) {
      setBulkSuccessMsg(`सभी ${count} नए दुकानदार एक साथ स्वीकृत कर दिए गए (डिफ़ॉल्ट पासवर्ड: monika123)`);
      setTimeout(() => setBulkSuccessMsg(null), 4000);
    }
  };

  const copyCredentialsText = () => {
    if (!approvedNotice) return;
    const loginIdDisplay = (approvedNotice as { username?: string }).username || approvedNotice.phone;
    const msg = `नमस्ते ${approvedNotice.ownerName} जी, आपकी दुकान ${approvedNotice.shopName} का खाता स्वीकृत हो गया है। लॉगिन ID: ${loginIdDisplay}, पासवर्ड: ${approvedNotice.password}`;
    navigator.clipboard?.writeText(msg);
    setCopiedCreds(true);
    setTimeout(() => setCopiedCreds(false), 2500);
  };

  const subTabs = [
    { key: 'CENTRAL_QUEUE', label: 'Central Approval Queue (22 Types)', count: pendingCentralReqs.length, icon: Layers },
    { key: 'APPROVAL_RULES', label: 'Approval Workflow Rules', count: rulesDraft.length, icon: Sliders },
    { key: 'RETAILERS', label: 'नए दुकानदार', count: pendingRetailers.length, icon: UserCheck },
    { key: 'EDITS', label: 'प्रोफाइल संशोधन', count: pendingEdits.length, icon: Edit },
    { key: 'PACKING', label: 'पैकिंग बदलाव व सुधार', count: pendingPackingReqs.length, icon: Package },
    { key: 'BILL_CORRECTIONS', label: 'बिल संशोधन', count: pendingBillCorrections.length, icon: FileText },
    { key: 'PAYMENT_CORRECTIONS', label: 'पेमेंट संशोधन', count: pendingPaymentCorrections.length, icon: IndianRupee },
    { key: 'PRODUCT_CHANGES', label: 'रेट/स्टॉक बदलाव', count: pendingProductChanges.length, icon: Tag },
    { key: 'RETURNS', label: 'माल वापसी', count: pendingReturns.length, icon: RotateCcw },
    { key: 'ORDERS', label: 'इमरजेंसी ऑर्डर्स', count: pendingOrders.length, icon: AlertTriangle },
    { key: 'CREDIT_APPROVALS', label: 'क्रेडिट सीमा अनुमोदन', count: pendingCreditApprovals.length, icon: ShieldCheck },
    { key: 'PAYMENTS', label: 'चेक व भुगतान', count: pendingPayments.length, icon: IndianRupee },
    { key: 'CLOSINGS', label: 'डे क्लोजिंग', count: pendingClosings.length, icon: Calendar },
    { key: 'DESIGN_PROFILE_REQUESTS', label: 'डिज़ाइन प्रोफ़ाइल अपडेट', count: pendingProfileRequests.length, icon: Edit },
    { key: 'PROMO_NOTICES', label: 'प्रमोशनल सूचना अनुमोदन', count: pendingPromoNotices.length, icon: Tag },
  ] as const;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-indigo-600" />
            <span>केंद्रीय स्वीकृति व सत्यापन केंद्र (Master Approvals Hub)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            नए दुकानदार, प्रोफाइल बदलाव, माल वापसी, इमरजेंसी आर्डर, चेक भुगतान व डे-क्लोजिंग को यहीं से पास या खारिज करें
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-3 py-1.5 rounded-lg bg-slate-100 text-slate-800 font-bold border border-slate-200 tabular-nums">
            कुल लंबित: {totalPending}
          </span>
        </div>
      </div>

      {/* Feedback Alerts */}
      {bulkSuccessMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{bulkSuccessMsg}</span>
        </div>
      )}

      {approvedNotice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="font-black text-emerald-900">
              ✓ {approvedNotice.shopName} स्वीकृत व सक्रिय हो गया!
            </p>
            <p className="text-emerald-800 font-mono mt-0.5">
              लॉगिन ID: <strong>{(approvedNotice as { username?: string }).username || approvedNotice.phone}</strong> · पासवर्ड:{' '}
              <strong>{approvedNotice.password}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyCredentialsText}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCreds ? 'कॉपी हो गया' : 'WhatsApp संदेश कॉपी करें'}</span>
            </button>
            <button
              type="button"
              onClick={() => setApprovedNotice(null)}
              className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-slate-600 font-bold cursor-pointer"
            >
              बंद करें
            </button>
          </div>
        </div>
      )}

      {/* Segmented Queue Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200 text-xs font-bold">
        {subTabs.map(tab => {
          const Icon = tab.icon;
          const isActive = selectedSubTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSelectedSubTab(tab.key)}
              className={`px-3 py-2 rounded-lg transition flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  isActive ? 'text-amber-300' : tab.count > 0 ? 'text-rose-600' : 'text-slate-400'
                }`}
              >
                ({tab.count})
              </span>
            </button>
          );
        })}
      </div>

      {/* 1. RETAILERS */}
      {selectedSubTab === 'RETAILERS' && (
        <div className="space-y-4">
          {pendingRetailers.length > 1 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleBulkApproveRetailers}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>सभी {pendingRetailers.length} लंबित दुकानदारों को एक साथ स्वीकृत करें</span>
              </button>
            </div>
          )}

          {pendingRetailers.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <UserCheck className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई नया दुकानदार रजिस्ट्रेशन लंबित नहीं है।</p>
              <p className="mt-1">दुकानदार स्वयं पंजीकरण करने पर यहाँ अनुमोदन के लिए दिखाई देंगे।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingRetailers.map(r => {
                const defaultVillageId =
                  r.villageId ||
                  villages.find((v) => v.name.toLowerCase() === (r.village || '').toLowerCase())?.id ||
                  '';
                const selectedVillageId = assignVillageMap[r.id] !== undefined ? assignVillageMap[r.id] : defaultVillageId;
                const assignedCredit = assignCreditMap[r.id] !== undefined ? assignCreditMap[r.id] : 25000;
                const assignedPass = assignPassMap[r.id] !== undefined ? assignPassMap[r.id] : r.loginPassword || 'monika123';
                const activeVillages = villages.filter((v) => v.isActive !== false);

                return (
                  <div
                    key={r.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {r.photoUrl && (
                          <SafeImage
                            src={r.photoUrl}
                            alt={r.shopName}
                            fallbackText={r.shopName}
                            className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
                          />
                        )}
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-900 text-sm truncate">{r.shopName}</h4>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            स्रोत: {r.registrationSource === 'SELF' || r.registrationSource === 'SELF_WEB' ? 'दुकानदार स्वयं पंजीकरण' : r.registrationSource === 'SALESMAN' ? 'फील्ड सेल्समैन' : r.registrationSource} · श्रेणी: {r.category}
                          </p>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold text-amber-700 shrink-0">PENDING APPROVAL</span>
                    </div>

                    <div className="space-y-1 text-slate-600 bg-white p-3 rounded-lg border border-slate-200">
                      <p>
                        मालिक: <strong className="text-slate-900">{r.ownerName}</strong>
                      </p>
                      <p>
                        मोबाइल (लॉगिन ID): <strong className="text-slate-900 font-mono">+91 {r.phone}</strong>
                        {r.alternatePhone && (
                          <span className="ml-2 font-mono text-[11px] text-slate-500">Alt: +91 {r.alternatePhone}</span>
                        )}
                      </p>
                      {r.email && <p>Email: <span className="font-mono text-slate-800">{r.email}</span></p>}
                      <p className="flex items-center gap-1 flex-wrap">
                        <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>गाँव: <strong className="text-slate-900">{r.village}</strong></span>
                        {r.pincode && <span className="font-mono text-indigo-700 font-bold">· PIN: {r.pincode}</span>}
                        {(r.tehsil || r.district) && (
                          <span className="text-slate-500">({[r.tehsil, r.district].filter(Boolean).join(', ')})</span>
                        )}
                      </p>
                      <p>पता: <span className="text-slate-800">{r.address}</span></p>
                      {r.gstNumber && <p className="font-mono text-[11px]">GSTIN: {r.gstNumber}</p>}
                      {r.remarks && <p className="text-[11px] text-slate-500">Remarks: {r.remarks}</p>}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">गाँव सत्यापित / बदलें (Village Master) *</label>
                        <select
                          value={selectedVillageId}
                          onChange={e => setAssignVillageMap(prev => ({ ...prev, [r.id]: e.target.value }))}
                          className="w-full p-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                        >
                          <option value="">-- Select Active Village --</option>
                          {activeVillages.map(v => (
                            <option key={v.id} value={v.id}>
                              {v.name} {v.pincode ? `(${v.pincode})` : ''} {v.tehsil ? `· ${v.tehsil}` : ''}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">क्रेडिट लिमिट (₹)</label>
                        <input
                          type="number"
                          value={assignedCredit}
                          onChange={e => setAssignCreditMap(prev => ({ ...prev, [r.id]: Number(e.target.value) }))}
                          className="w-full p-1.5 rounded-lg border border-slate-300 bg-white text-xs font-bold font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">पासवर्ड तय करें</label>
                        <input
                          type="text"
                          value={assignedPass}
                          onChange={e => setAssignPassMap(prev => ({ ...prev, [r.id]: e.target.value }))}
                          className="w-full p-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold text-indigo-700"
                        />
                      </div>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={assignReviewNoteMap[r.id] || ''}
                        onChange={e => setAssignReviewNoteMap(prev => ({ ...prev, [r.id]: e.target.value }))}
                        placeholder="Verification note (optional)..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </div>

                    {r.approvalHistory && r.approvalHistory.length > 0 && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200 space-y-1 max-h-24 overflow-y-auto">
                        <div className="text-[10px] font-bold text-slate-500">Approval History</div>
                        {r.approvalHistory.map((ah) => (
                          <div key={ah.id} className="text-[10px] text-slate-600 flex justify-between gap-2">
                            <span>
                              <strong>{ah.action}</strong> by {ah.actorName} ({ah.actorRole})
                              {ah.villageName ? ` · Village: ${ah.villageName}` : ''}
                              {ah.note ? ` · ${ah.note}` : ''}
                            </span>
                            <span className="font-mono text-slate-400 shrink-0">
                              {new Date(ah.timestamp).toLocaleDateString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleApproveRetailer(r)}
                        className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>स्वीकृत करें (Approve)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRejectTargetRetailer(r);
                          setRejectReasonInput('');
                        }}
                        className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold transition flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>अस्वीकार</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. PROFILE EDITS */}
      {selectedSubTab === 'EDITS' && (
        <div>
          {pendingEdits.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <Edit className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित प्रोफाइल संशोधन अनुरोध नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingEdits.map(r => {
                const req = r.pendingEditRequest!;
                return (
                  <div key={r.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold text-slate-900 text-sm">{r.shopName}</h4>
                      <span className="text-[11px] text-indigo-700 font-bold">प्रोफाइल संशोधन</span>
                    </div>

                    <div className="space-y-2 p-3 bg-white rounded-lg border border-slate-200">
                      {req.shopName && (
                        <div>
                          <span className="text-[10px] text-slate-400 block">दुकान का नाम:</span>
                          <div className="flex items-center gap-2">
                            <span className="line-through text-slate-400">{r.shopName}</span>
                            <span>→</span>
                            <span className="font-bold text-emerald-700">{req.shopName}</span>
                          </div>
                        </div>
                      )}
                      {req.ownerName && (
                        <div>
                          <span className="text-[10px] text-slate-400 block">मालिक का नाम:</span>
                          <span className="font-bold text-emerald-700">{req.ownerName}</span>
                        </div>
                      )}
                      {req.address && (
                        <div>
                          <span className="text-[10px] text-slate-400 block">नया पता:</span>
                          <div className="text-slate-800 font-semibold">{req.address}</div>
                        </div>
                      )}
                      {req.phone && (
                        <div>
                          <span className="text-[10px] text-slate-400 block">नया फोन:</span>
                          <div className="font-bold text-slate-900 font-mono">+91 {req.phone}</div>
                        </div>
                      )}
                      {req.whatsappNumber && (
                        <div>
                          <span className="text-[10px] text-slate-400 block">नया व्हाट्सएप:</span>
                          <div className="font-bold text-emerald-700 font-mono">+91 {req.whatsappNumber}</div>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => approveProfileEdit(r.id)}
                        className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition shadow-xs cursor-pointer"
                      >
                        संशोधन स्वीकृत करें
                      </button>
                      <button
                        type="button"
                        onClick={() => rejectProfileEdit(r.id)}
                        className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold transition cursor-pointer"
                      >
                        अस्वीकार
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2B. PACKING MODIFICATIONS & MISTAKE CORRECTIONS */}
      {selectedSubTab === 'PACKING' && (
        <div>
          {pendingPackingReqs.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <Package className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित पैकिंग बदलाव या गलती सुधार अनुरोध नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingPackingReqs.map(req => {
                const consent = packConsentMap[req.id] ?? Boolean(req.shopkeeperConsent);
                return (
                  <div key={req.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-indigo-700">{req.orderNumber}</span>
                          <span className="font-bold text-slate-800">{req.requestType.replace(/_/g, ' ')}</span>
                          {req.requestType === 'CORRECTION' && (
                            <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                              Post-Bill Correction
                            </span>
                          )}
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm mt-0.5">{req.retailerName}</h4>
                      </div>
                      {req.priceDifference !== undefined && (
                        <span
                          className={`font-mono font-black text-sm tabular-nums ${
                            req.priceDifference >= 0 ? 'text-emerald-700' : 'text-rose-600'
                          }`}
                        >
                          {req.priceDifference >= 0 ? '+' : ''}₹{req.priceDifference.toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>

                    <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1 text-slate-700">
                      <p className="font-bold text-slate-900">
                        {req.productName}
                        {req.replacementProductName ? (
                          <span className="text-purple-700"> → {req.replacementProductName} ({req.replacementQty} यूनिट)</span>
                        ) : (
                          <span className="font-mono text-slate-600 ml-2">
                            ({req.originalQty ?? 0} → {req.requestedQty} यूनिट)
                          </span>
                        )}
                      </p>
                      <p className="text-[11px]">कारण: {req.reason}</p>
                      {req.schemeDifference && (
                        <p className="text-[11px] text-indigo-700 font-semibold">स्कीम: {req.schemeDifference}</p>
                      )}
                      <p className="text-[11px] text-slate-400">पैकर: {req.requestedByName}</p>
                    </div>

                    {req.requestType === 'REPLACE_ITEM' && (
                      <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={consent}
                          onChange={e => setPackConsentMap(p => ({ ...p, [req.id]: e.target.checked }))}
                        />
                        <span>दुकानदार सहमति (Shopkeeper Consent Verified)</span>
                      </label>
                    )}

                    <input
                      type="text"
                      value={packReviewNoteMap[req.id] || ''}
                      onChange={e => setPackReviewNoteMap(p => ({ ...p, [req.id]: e.target.value }))}
                      placeholder="एडमिन समीक्षा टिप्पणी (वैकल्पिक)..."
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          const res = await resolvePackingRequest(req.id, 'APPROVE', packReviewNoteMap[req.id], consent);
                          if (res.success) {
                            setBulkSuccessMsg(`${req.orderNumber} (${req.requestType}) स्वीकृत व लागू हो गया!`);
                            setTimeout(() => setBulkSuccessMsg(null), 3500);
                          }
                        }}
                        className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition cursor-pointer"
                      >
                        स्वीकृत करें (Approve & Update Order)
                      </button>
                      <button
                        type="button"
                        onClick={() => resolvePackingRequest(req.id, 'REJECT', packReviewNoteMap[req.id] || 'Rejected by Admin')}
                        className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold transition cursor-pointer"
                      >
                        खारिज
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2C. BILL CORRECTIONS */}
      {selectedSubTab === 'BILL_CORRECTIONS' && (
        <div>
          {pendingBillCorrections.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <FileText className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित BUSY बिल संशोधन अनुरोध नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingBillCorrections.map(bc => (
                <div key={bc.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono font-bold text-indigo-700">{bc.orderNumber}</span>
                      <h4 className="font-bold text-slate-900 text-sm mt-0.5">{bc.retailerName}</h4>
                      <p className="text-[11px] text-slate-500">अनुरोधकर्ता: {bc.requestedByName}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="line-through text-slate-400">₹{bc.previousAmount.toLocaleString('en-IN')}</div>
                      <div className="font-black text-emerald-700 text-sm">₹{bc.newAmount.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1 text-slate-700">
                    <p className="font-mono">
                      Invoice: <span className="line-through text-slate-400">{bc.previousInvoiceNumber}</span> →{' '}
                      <strong className="text-slate-900">{bc.newInvoiceNumber}</strong>
                    </p>
                    {bc.busyAdjustmentRef && <p className="font-mono">BUSY Adj Ref: {bc.busyAdjustmentRef}</p>}
                    <p>कारण: <strong>{bc.reason}</strong></p>
                  </div>
                  <input
                    type="text"
                    value={adminNoteMap[bc.id] || ''}
                    onChange={e => setAdminNoteMap(p => ({ ...p, [bc.id]: e.target.value }))}
                    placeholder="एडमिन टिप्पणी (वैकल्पिक)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await resolveBillCorrection(bc.id, 'APPROVE', adminNoteMap[bc.id]);
                        if (res.success) {
                          setBulkSuccessMsg(`बिल संशोधन (${bc.newInvoiceNumber}) स्वीकृत हो गया!`);
                          setTimeout(() => setBulkSuccessMsg(null), 3500);
                        }
                      }}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                    >
                      स्वीकृत करें व लेजर अपडेट करें
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveBillCorrection(bc.id, 'REJECT', adminNoteMap[bc.id] || 'Rejected by Admin')}
                      className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      खारिज
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2D. PAYMENT CORRECTIONS */}
      {selectedSubTab === 'PAYMENT_CORRECTIONS' && (
        <div>
          {pendingPaymentCorrections.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <IndianRupee className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित पेमेंट संशोधन अनुरोध नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingPaymentCorrections.map(pc => (
                <div key={pc.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono font-bold text-indigo-700">{pc.receiptNumber}</span>
                      <h4 className="font-bold text-slate-900 text-sm mt-0.5">{pc.retailerName}</h4>
                      <p className="text-[11px] text-slate-500">अनुरोधकर्ता: {pc.requestedByName}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="line-through text-slate-400">₹{pc.previousAmount.toLocaleString('en-IN')}</div>
                      <div className="font-black text-emerald-700 text-sm">₹{pc.newAmount.toLocaleString('en-IN')}</div>
                    </div>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1 text-slate-700">
                    <p>
                      माध्यम: <span className="line-through text-slate-400">{pc.previousMode}</span> →{' '}
                      <strong>{pc.newMode}</strong>
                    </p>
                    <p>कारण: <strong>{pc.reason}</strong></p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await resolvePaymentCorrection(pc.id, 'APPROVE');
                        if (res.success) {
                          setBulkSuccessMsg(`पेमेंट संशोधन (${pc.receiptNumber}) स्वीकृत हो गया!`);
                          setTimeout(() => setBulkSuccessMsg(null), 3500);
                        }
                      }}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                    >
                      स्वीकृत करें
                    </button>
                    <button
                      type="button"
                      onClick={() => resolvePaymentCorrection(pc.id, 'REJECT')}
                      className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      खारिज
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 2E. PRODUCT RATE/STOCK/GST CHANGE REQUESTS */}
      {selectedSubTab === 'PRODUCT_CHANGES' && (
        <div>
          {pendingProductChanges.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <Tag className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित उत्पाद रेट/स्टॉक/GST बदलाव अनुरोध नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingProductChanges.map(pcr => (
                <div key={pcr.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{pcr.productName}</h4>
                    <p className="text-[11px] text-slate-500">अनुरोधकर्ता: {pcr.requestedByName}</p>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1 font-mono text-slate-700">
                    {pcr.requestedUpdates.stockCases !== undefined && (
                      <p>New Stock Cases: <strong>{pcr.requestedUpdates.stockCases}</strong></p>
                    )}
                    {pcr.requestedUpdates.godownLocation && (
                      <p>Godown: <strong>{pcr.requestedUpdates.godownLocation}</strong></p>
                    )}
                    <p className="font-sans">कारण: <strong>{pcr.reason}</strong></p>
                  </div>
                  <input
                    type="text"
                    value={adminNoteMap[pcr.id] || ''}
                    onChange={e => setAdminNoteMap(p => ({ ...p, [pcr.id]: e.target.value }))}
                    placeholder="एडमिन टिप्पणी (वैकल्पिक)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await resolveProductChangeRequest(pcr.id, 'APPROVE', adminNoteMap[pcr.id]);
                        if (res.success) {
                          setBulkSuccessMsg(`${pcr.productName} बदलाव स्वीकृत हो गया!`);
                          setTimeout(() => setBulkSuccessMsg(null), 3500);
                        }
                      }}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                    >
                      स्वीकृत व लागू करें
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveProductChangeRequest(pcr.id, 'REJECT', adminNoteMap[pcr.id] || 'Rejected by Admin')}
                      className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      खारिज
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. RETURNS */}
      {selectedSubTab === 'RETURNS' && (
        <div>
          {pendingReturns.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <RotateCcw className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित माल वापसी अनुरोध नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingReturns.map(r => (
                <div key={r.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-2.5">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-bold text-slate-900 text-sm">{r.retailerName}</span>
                      <p className="text-[11px] text-slate-500 mt-0.5">{r.village}</p>
                    </div>
                    <span className="font-mono font-bold text-rose-600 text-sm tabular-nums">
                      ₹{r.creditAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-slate-700">
                    <p className="font-semibold">
                      {r.quantity}x {r.productName}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      कारण: {r.reason} · रिपोर्टर: {r.reporterName} ({r.reportedByRole})
                    </p>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => approveReturn(r.id)}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      स्वीकार करें व खाता क्रेडिट दें
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectReturn(r.id)}
                      className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl text-xs font-bold transition cursor-pointer"
                    >
                      खारिज
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 4. EMERGENCY / PRIORITY ORDERS APPROVAL */}
      {selectedSubTab === 'ORDERS' && (
        <div>
          {pendingOrders.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <AlertTriangle className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई आपातकालीन आर्डर अनुमोदन के लिए लंबित नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingOrders.map(o => (
                <div key={o.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono font-bold text-rose-700">{o.orderNumber}</span>
                      <p className="font-bold text-slate-900 text-sm mt-0.5">{o.retailerName}</p>
                      <p className="text-[11px] text-slate-500">
                        {o.village} · बुक किया: {o.salesmanName}
                      </p>
                    </div>
                    <span className="font-mono font-bold text-indigo-700 text-xs tabular-nums">
                      {o.orderMode === 'PHOTO' ? `${o.photoPages?.length || 1} Photo Page(s)` : `${o.items.length} SKU`}
                    </span>
                  </div>

                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-[11px] text-slate-600">
                    स्थिति: <strong>{o.status}</strong> · {o.items.length} उत्पाद
                    {o.deliveryNotes && <p className="mt-1 text-slate-500">{o.deliveryNotes}</p>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => approveOrder(o.id)}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition cursor-pointer"
                    >
                      प्राथमिकता अप्रूव करें (Approve)
                    </button>
                    <button
                      type="button"
                      onClick={() => onViewOrderInvoice(o)}
                      className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>बिल देखें</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectOrder(o.id, 'Admin Rejected from Approvals Hub')}
                      className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold transition cursor-pointer"
                    >
                      रद्द करें
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. PAYMENTS / CHEQUE APPROVAL */}
      {selectedSubTab === 'PAYMENTS' && (
        <div>
          {pendingPayments.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <IndianRupee className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित चेक या भुगतान अनुमोदन नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingPayments.map(p => (
                <div key={p.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono font-bold text-indigo-700">{p.receiptNumber}</span>
                      <h4 className="font-bold text-slate-900 text-sm mt-0.5">{p.retailerName}</h4>
                      <p className="text-[11px] text-slate-500">
                        {p.village} · कलेक्टर: {p.collectorName} ({p.collectedByRole})
                      </p>
                    </div>
                    <span className="font-mono font-black text-emerald-700 text-base tabular-nums">
                      ₹{p.amount.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-[11px] space-y-1 text-slate-700">
                    <p>
                      भुगतान माध्यम: <strong>{p.mode}</strong>
                    </p>
                    {p.chequeNumber && (
                      <p className="font-mono">
                        चेक सं: <strong>{p.chequeNumber}</strong> · बैंक: {p.chequeBank} · दिनांक: {p.chequeDate}
                      </p>
                    )}
                    {p.upiTxnId && <p className="font-mono">UPI Ref: {p.upiTxnId}</p>}
                    {p.notes && <p className="text-slate-500">{p.notes}</p>}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => approvePayment(p.id)}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition cursor-pointer"
                    >
                      चेक/भुगतान स्वीकृत व खाता जमा करें
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectPayment(p.id)}
                      className="px-3 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold transition cursor-pointer"
                    >
                      अस्वीकार
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 6. DAY CLOSINGS APPROVAL */}
      {selectedSubTab === 'CLOSINGS' && (
        <div>
          {pendingClosings.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <Calendar className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई लंबित डे-क्लोजिंग सत्यापन नहीं है।</p>
              <p className="mt-1">सेल्समैन द्वारा दिन के अंत में रिपोर्ट सबमिट करने पर यहाँ दिखेगी।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingClosings.map(c => (
                <div key={c.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{c.salesmanName}</h4>
                      <p className="text-[11px] text-slate-500">{c.beatName} · {c.date}</p>
                    </div>
                    <span className="font-bold text-amber-700">सत्यापन लंबित</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 p-2.5 bg-white rounded-lg border border-slate-200 font-mono tabular-nums">
                    <div>
                      <span className="text-slate-400 block text-[10px]">विज़िट्स</span>
                      <strong>{c.visitedShops}/{c.totalAssignedShops}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">कुल आर्डर</span>
                      <strong>₹{c.totalOrderValue.toLocaleString('en-IN')}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px]">कुल संग्रह</span>
                      <strong className="text-emerald-700">₹{c.totalCollected.toLocaleString('en-IN')}</strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => verifyDayClosing(c.id)}
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold transition cursor-pointer"
                  >
                    हैंडओवर सत्यापित व अप्रूव करें (Verify Handover)
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 7. CREDIT OVER-LIMIT / OVERDUE ORDER APPROVALS */}
      {selectedSubTab === 'CREDIT_APPROVALS' && (
        <div>
          {pendingCreditApprovals.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <ShieldCheck className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई क्रेडिट ओवर-लिमिट या ओवरड्यू ऑर्डर अनुमोदन लंबित नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingCreditApprovals.map(ca => (
                <div key={ca.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono font-bold text-indigo-700">{ca.orderNumber}</span>
                      <h4 className="font-bold text-slate-900 text-sm mt-0.5">{ca.retailerName}</h4>
                      <p className="text-[11px] text-slate-500">{ca.reason}</p>
                    </div>
                    <span className="font-mono font-black text-slate-900 text-sm tabular-nums">
                      ₹{ca.requestedAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 p-2.5 bg-white rounded-lg border border-slate-200 font-mono text-[11px] tabular-nums">
                    <div>Due: <strong>₹{(ca.currentDue ?? 0).toLocaleString('en-IN')}</strong></div>
                    <div>Limit: <strong>₹{(ca.creditLimit ?? 0).toLocaleString('en-IN')}</strong></div>
                    <div>Projected: <strong>₹{(ca.projectedDue ?? 0).toLocaleString('en-IN')}</strong></div>
                  </div>
                  <input
                    type="text"
                    value={adminNoteMap[ca.id] || ''}
                    onChange={e => setAdminNoteMap(p => ({ ...p, [ca.id]: e.target.value }))}
                    placeholder="समीक्षा नोट (Optional Review Note)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => resolveCreditApproval(ca.id, 'APPROVE', adminNoteMap[ca.id] || 'Approved by Admin')}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                    >
                      Approve Credit Order
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveCreditApproval(ca.id, 'REJECT', adminNoteMap[ca.id] || 'Rejected by Admin')}
                      className="px-4 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 8. DESIGN MANAGER SHOPKEEPER PROFILE UPDATE REQUESTS */}
      {selectedSubTab === 'DESIGN_PROFILE_REQUESTS' && (
        <div>
          {pendingProfileRequests.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <UserCheck className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">Design Manager द्वारा कोई दुकानदार प्रोफ़ाइल अपडेट अनुरोध लंबित नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingProfileRequests.map(req => (
                <div key={req.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-sm">{req.shopName}</h4>
                      <p className="text-[11px] text-slate-500">
                        Requested by: <strong>{req.requestedByName}</strong> ({req.requestedByRole})
                      </p>
                      {req.descriptionNote && <p className="text-[11px] text-slate-600 mt-1">Note: {req.descriptionNote}</p>}
                    </div>
                    {req.sensitiveFieldsTouched.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                        Sensitive: {req.sensitiveFieldsTouched.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200 space-y-1 font-mono text-[11px]">
                    {Object.keys(req.proposedValues).map(k => (
                      <div key={k}>
                        <span className="font-bold text-slate-800">{k}:</span>{' '}
                        <span className="text-rose-600 line-through">
                          {String((req.oldValues as Record<string, unknown>)[k] || '—')}
                        </span>{' '}
                        →{' '}
                        <span className="text-emerald-700 font-bold">
                          {String((req.proposedValues as Record<string, unknown>)[k] || '—')}
                        </span>
                      </div>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={adminNoteMap[req.id] || ''}
                    onChange={e => setAdminNoteMap(p => ({ ...p, [req.id]: e.target.value }))}
                    placeholder="Admin Review Note (Optional)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => reviewProfileUpdateRequest(req.id, 'APPROVE', adminNoteMap[req.id])}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                    >
                      Approve & Apply Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewProfileUpdateRequest(req.id, 'REJECT', adminNoteMap[req.id] || 'Rejected by Admin')}
                      className="px-4 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 10. CENTRAL APPROVAL QUEUE (ALL 22 APPROVAL TYPES) */}
      {selectedSubTab === 'CENTRAL_QUEUE' && (
        <div className="space-y-4">
          {centralNotice && (
            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
                centralNotice.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-700'
              }`}
            >
              <span>{centralNotice.text}</span>
              <button type="button" onClick={() => setCentralNotice(null)} className="text-[11px] cursor-pointer">Close</button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="ALL">All 22 Approval Categories ({genericApprovalRequests.length})</option>
                {ALL_APPROVAL_CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>{c.label}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'PENDING_ONLY' | 'ALL')}
                className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="PENDING_ONLY">Pending / Review Only</option>
                <option value="ALL">All Requests (Including History)</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => setShowNewExceptionModal(true)}
              className="px-3.5 py-2 rounded-xl bg-[#13A89E] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> + Submit Exception / Approval Request
            </button>
          </div>

          <div className="space-y-3">
            {genericApprovalRequests
              .filter((r) => catFilter === 'ALL' || (r.requestType || r.category) === catFilter)
              .filter((r) => statusFilter === 'ALL' || r.status === 'PENDING' || r.status === 'UNDER_REVIEW' || r.status === 'CORRECTION_REQUESTED')
              .map((req) => {
                const isSelf = req.requestedById === currentUser?.id && blockSelfApproval;
                const approverCandidates = users.filter((u) => u.role === 'ADMIN' || u.role === 'SUPER_ADMIN');
                const displayType = String(req.requestType || req.category || 'SPECIAL_EXCEPTION');
                const displayReqCode = req.requestNumber || req.id;
                const displayDate = req.requestedAt || req.createdAt || new Date().toISOString();
                return (
                  <div key={req.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 text-xs space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold text-[#142B3B]">{displayReqCode}</span>
                          <span className="text-[11px] font-bold text-[#13A89E]">{displayType.replace(/_/g, ' ')}</span>
                          <span className={`text-[10px] font-bold ${req.priority === 'URGENT' || req.priority === 'HIGH' ? 'text-rose-600' : 'text-slate-500'}`}>
                            · Priority: {req.priority}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm mt-0.5">{req.title}</h4>
                        <p className="text-[11px] text-slate-500">
                          Requested by: <strong>{req.requestedByName}</strong> ({req.requestedByRole}) · {new Date(displayDate).toLocaleString()}
                          {req.relatedLabel ? ` · Record: ${req.relatedLabel}` : ''}
                        </p>
                      </div>
                      <span className={`font-bold text-[11px] ${req.status === 'APPROVED' ? 'text-emerald-700' : req.status === 'REJECTED' ? 'text-rose-600' : 'text-amber-700'}`}>
                        {req.status}
                      </span>
                    </div>

                    {req.reason && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-slate-700">
                        <strong>Reason / Summary:</strong> {req.reason}
                      </div>
                    )}

                    {(req.previousSummary || req.requestedSummary) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-lg bg-white border border-slate-200">
                        <div>
                          <span className="text-[10px] uppercase font-bold text-slate-400 block">Previous Value</span>
                          <span className="text-slate-700 font-mono text-[11px]">{req.previousSummary || '—'}</span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-[#13A89E] block">Requested New Value</span>
                          <span className="text-slate-900 font-mono font-bold text-[11px]">{req.requestedSummary || '—'}</span>
                        </div>
                      </div>
                    )}

                    {req.attachmentUrl && (
                      <div className="flex items-center gap-2">
                        <SafeImage src={req.attachmentUrl} alt="Attachment" fallbackText="DOC" className="w-16 h-16 rounded-lg object-cover border border-slate-200" />
                        <span className="text-[11px] text-slate-500">Attached Evidence</span>
                      </div>
                    )}

                    {req.history && req.history.length > 0 && (
                      <div className="text-[11px] text-slate-500 space-y-0.5">
                        <strong className="text-slate-700 flex items-center gap-1"><Clock className="w-3 h-3" /> Audit History:</strong>
                        {req.history.map((h, idx) => (
                          <div key={idx} className="font-mono text-[10px]">
                            {new Date(h.timestamp).toLocaleString()} · {h.action} by {h.actorName}{h.actorRole ? ` (${h.actorRole})` : ''}{h.note ? ` — "${h.note}"` : ''}
                          </div>
                        ))}
                      </div>
                    )}

                    {(req.status === 'PENDING' || req.status === 'UNDER_REVIEW' || req.status === 'CORRECTION_REQUESTED') && (
                      <div className="space-y-2 pt-2 border-t border-slate-200">
                        {isSelf && (
                          <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-semibold text-[11px]">
                            Anti-Self-Approval Policy Active: आप स्वयं द्वारा सबमिट किए गए अनुरोध को Approve/Reject नहीं कर सकते।
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={centralRemarkMap[req.id] || ''}
                            onChange={(e) => setCentralRemarkMap((p) => ({ ...p, [req.id]: e.target.value }))}
                            placeholder="Remark / Rejection Reason / Correction Note..."
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                          />
                          <div className="flex gap-1.5">
                            <select
                              value={centralAssigneeMap[req.id] || req.assignedApproverId || ''}
                              onChange={(e) => setCentralAssigneeMap((p) => ({ ...p, [req.id]: e.target.value }))}
                              className="flex-1 px-2 py-1.5 rounded-lg border border-slate-300 bg-white"
                            >
                              <option value="">Assign Approver...</option>
                              {approverCandidates.map((u) => (
                                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={async () => {
                                const assigneeId = centralAssigneeMap[req.id];
                                if (!assigneeId) return;
                                const targetUser = approverCandidates.find((u) => u.id === assigneeId);
                                const res = await actOnCentralApproval(req.id, {
                                  action: 'ASSIGN_APPROVER',
                                  approverId: assigneeId,
                                  approverName: targetUser?.name,
                                });
                                setCentralNotice(res.success ? { type: 'ok', text: 'Approver assigned.' } : { type: 'err', text: res.error || 'Failed' });
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-200 font-bold cursor-pointer"
                            >
                              Assign
                            </button>
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={async () => {
                              const res = await actOnCentralApproval(req.id, {
                                action: 'APPROVE',
                                remark: centralRemarkMap[req.id] || undefined,
                              });
                              setCentralNotice(res.success ? { type: 'ok', text: `${displayReqCode} Approved.` } : { type: 'err', text: res.error || 'Failed' });
                            }}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={async () => {
                              const remark = (centralRemarkMap[req.id] || '').trim();
                              if (!remark) {
                                setCentralNotice({ type: 'err', text: 'Reject करने के लिए कारण (Remark) लिखना अनिवार्य है।' });
                                return;
                              }
                              const res = await actOnCentralApproval(req.id, { action: 'REJECT', remark });
                              setCentralNotice(res.success ? { type: 'ok', text: `${displayReqCode} Rejected.` } : { type: 'err', text: res.error || 'Failed' });
                            }}
                            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-bold cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const remark = (centralRemarkMap[req.id] || '').trim() || 'Please attach supporting clarification';
                              const res = await actOnCentralApproval(req.id, { action: 'REQUEST_CORRECTION', remark });
                              setCentralNotice(res.success ? { type: 'ok', text: 'Correction requested.' } : { type: 'err', text: res.error || 'Failed' });
                            }}
                            className="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 font-bold cursor-pointer"
                          >
                            Request Correction
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const remark = (centralRemarkMap[req.id] || '').trim();
                              if (!remark) return;
                              const res = await actOnCentralApproval(req.id, { action: 'ADD_REMARK', remark });
                              setCentralNotice(res.success ? { type: 'ok', text: 'Remark added.' } : { type: 'err', text: res.error || 'Failed' });
                            }}
                            className="px-3 py-2 rounded-xl bg-white border border-slate-300 font-bold cursor-pointer"
                          >
                            Add Remark
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            {genericApprovalRequests.length === 0 && (
              <div className="text-center py-10 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
                कोई Central Approval अनुरोध लंबित नहीं है। ऊपर से नया Exception Request सबमिट कर सकते हैं।
              </div>
            )}
          </div>

          {showNewExceptionModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await createCentralApproval(newReqForm);
                  if (res.success) {
                    setShowNewExceptionModal(false);
                    setNewReqForm({ requestType: 'SPECIAL_EXCEPTION', title: '', reason: '', priority: 'NORMAL', relatedLabel: '' });
                    setCentralNotice({ type: 'ok', text: 'New approval request submitted to queue.' });
                  } else {
                    setCentralNotice({ type: 'err', text: res.error || 'Submission failed' });
                  }
                }}
                className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 text-xs border border-slate-200 shadow-2xl"
              >
                <h4 className="font-bold text-sm text-slate-900">Submit Exception / Approval Request</h4>
                <div>
                  <label className="block font-semibold mb-1">Approval Category</label>
                  <select
                    value={newReqForm.requestType}
                    onChange={(e) => setNewReqForm((p) => ({ ...p, requestType: e.target.value as CentralApprovalRequestType }))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white"
                  >
                    {ALL_APPROVAL_CATEGORIES.map((c) => (
                      <option key={c.key} value={c.key}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Request Title *</label>
                  <input type="text" required value={newReqForm.title} onChange={(e) => setNewReqForm((p) => ({ ...p, title: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Related Record (Order/Shop/Invoice)</label>
                  <input type="text" value={newReqForm.relatedLabel} onChange={(e) => setNewReqForm((p) => ({ ...p, relatedLabel: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Priority</label>
                  <select value={newReqForm.priority} onChange={(e) => setNewReqForm((p) => ({ ...p, priority: e.target.value as 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT' }))} className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white">
                    <option value="LOW">LOW</option>
                    <option value="NORMAL">NORMAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Reason *</label>
                  <textarea rows={3} required value={newReqForm.reason} onChange={(e) => setNewReqForm((p) => ({ ...p, reason: e.target.value }))} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowNewExceptionModal(false)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">Cancel</button>
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#13A89E] text-white font-bold cursor-pointer">Submit Request</button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* 11. APPROVAL WORKFLOW RULES CONFIGURATOR */}
      {selectedSubTab === 'APPROVAL_RULES' && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <label className="flex items-center gap-2.5 font-bold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={blockSelfApproval}
                onChange={(e) => setBlockSelfApproval(e.target.checked)}
              />
              <span>Enforce Anti-Self-Approval Rule (Creator cannot approve/reject own request)</span>
            </label>
            <button
              type="button"
              disabled={savingRules}
              onClick={async () => {
                setSavingRules(true);
                const res = await updateApprovalRules({ rules: rulesDraft, blockSelfApproval });
                setSavingRules(false);
                setCentralNotice(
                  res.success
                    ? { type: 'ok', text: 'Approval Workflow Rules saved to database.' }
                    : { type: 'err', text: res.error || 'Failed to save rules' }
                );
              }}
              className="px-4 py-2 rounded-xl bg-[#13A89E] text-white font-bold cursor-pointer"
            >
              {savingRules ? 'Saving...' : 'Save Approval Rules'}
            </button>
          </div>

          <div className="erp-table-wrap border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                <tr>
                  <th className="p-2.5">Approval Type</th>
                  <th className="p-2.5 text-center">Required</th>
                  <th className="p-2.5">Level</th>
                  <th className="p-2.5">Default Role</th>
                  <th className="p-2.5 text-right">SLA (Hrs)</th>
                  <th className="p-2.5 text-right">Max Limit (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rulesDraft.map((rule, idx) => (
                  <tr key={rule.requestType}>
                    <td className="p-2.5 font-semibold">{rule.label}</td>
                    <td className="p-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={rule.requireApproval !== false}
                        onChange={(e) =>
                          setRulesDraft((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, requireApproval: e.target.checked } : r))
                          )
                        }
                      />
                    </td>
                    <td className="p-2.5">
                      <select
                        value={rule.level}
                        onChange={(e) =>
                          setRulesDraft((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, level: e.target.value as 'SINGLE' | 'MULTI' } : r))
                          )
                        }
                        className="px-2 py-1 rounded border border-slate-300 bg-white"
                      >
                        <option value="SINGLE">SINGLE</option>
                        <option value="MULTI">MULTI</option>
                      </select>
                    </td>
                    <td className="p-2.5">
                      <select
                        value={rule.autoAssignToRole}
                        onChange={(e) =>
                          setRulesDraft((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, autoAssignToRole: e.target.value as UserRole } : r))
                          )
                        }
                        className="px-2 py-1 rounded border border-slate-300 bg-white"
                      >
                        <option value="ADMIN">ADMIN</option>
                        <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                        <option value="BILLER">BILLER</option>
                      </select>
                    </td>
                    <td className="p-2.5 text-right">
                      <input
                        type="number"
                        min={1}
                        value={rule.deadlineHours}
                        onChange={(e) =>
                          setRulesDraft((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, deadlineHours: Number(e.target.value) || 24 } : r))
                          )
                        }
                        className="w-16 px-2 py-1 rounded border border-slate-300 text-right font-mono"
                      />
                    </td>
                    <td className="p-2.5 text-right">
                      <input
                        type="number"
                        min={0}
                        value={rule.maxAmountLimit ?? 0}
                        onChange={(e) =>
                          setRulesDraft((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, maxAmountLimit: Number(e.target.value) || 0 } : r))
                          )
                        }
                        className="w-24 px-2 py-1 rounded border border-slate-300 text-right font-mono"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 9. PROMOTIONAL NOTICES APPROVAL */}
      {selectedSubTab === 'PROMO_NOTICES' && (
        <div>
          {pendingPromoNotices.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              <Tag className="w-9 h-9 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-600">कोई प्रमोशनल सूचना अनुमोदन लंबित नहीं है।</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingPromoNotices.map(ann => (
                <div key={ann.id} className="p-4 rounded-xl bg-slate-50/70 border border-slate-200 text-xs space-y-3">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-indigo-700">
                      {ann.priority || 'INFO'} · {ann.audience}
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm mt-0.5">{ann.title}</h4>
                    <p className="text-slate-600 mt-1">{ann.message}</p>
                    <p className="text-[11px] text-slate-500 mt-1 font-mono">
                      By {ann.createdByName || ann.createdBy} · {ann.startDate || '-'} → {ann.expiryDate || '-'}
                    </p>
                  </div>
                  <input
                    type="text"
                    value={adminNoteMap[ann.id] || ''}
                    onChange={e => setAdminNoteMap(p => ({ ...p, [ann.id]: e.target.value }))}
                    placeholder="Admin Review Note (Optional)..."
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => reviewPromoContent(ann.id, 'PUBLISH', adminNoteMap[ann.id])}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                    >
                      Approve & Publish Notice
                    </button>
                    <button
                      type="button"
                      onClick={() => reviewPromoContent(ann.id, 'REJECT', adminNoteMap[ann.id] || 'Rejected by Admin')}
                      className="px-4 py-2 bg-slate-200 hover:bg-rose-100 hover:text-rose-700 text-slate-700 rounded-xl font-bold cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Mandatory Shopkeeper Rejection Reason Modal */}
      {rejectTargetRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-rose-600">
              <XCircle className="w-5 h-5" />
              <h4 className="font-bold text-sm text-slate-900">
                दुकानदार पंजीकरण अस्वीकार करें — {rejectTargetRetailer.shopName}
              </h4>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Rejection Reason (अस्वीकृति का कारण अनिवार्य) *</label>
              <textarea
                rows={3}
                required
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="जैसे: गलत पता / डुप्लीकेट नंबर / गाँव सत्यापित नहीं..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTargetRetailer(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                disabled={!rejectReasonInput.trim()}
                onClick={async () => {
                  await rejectShopkeeper(rejectTargetRetailer.id, rejectReasonInput.trim());
                  setRejectTargetRetailer(null);
                  setRejectReasonInput('');
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
