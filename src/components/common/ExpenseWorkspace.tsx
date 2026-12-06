import React, { useMemo, useState } from 'react';
import {
  Receipt,
  PlusCircle,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Wallet,
  Settings2,
  FileSpreadsheet,
  Search,
  Download,
  Printer,
  Edit3,
  Trash2,
  Eye,
  Fuel,
  Clock,
  ShieldAlert,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type {
  ExpenseCategoryConfig,
  ExpenseStatus,
  StaffExpenseEntry,
  UserRole,
} from '../../types';
import { isAdminRole } from '../../types';

export type ExpenseWorkspaceTab =
  | 'SUBMIT'
  | 'MY_EXPENSES'
  | 'APPROVALS'
  | 'REIMBURSEMENTS'
  | 'CONFIG'
  | 'REPORTS';

interface ExpenseWorkspaceProps {
  initialTab?: ExpenseWorkspaceTab;
  showTabsBar?: boolean;
  allowedTabs?: ExpenseWorkspaceTab[];
}

const EXPENSE_STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING: 'Pending Approval',
  PENDING_APPROVAL: 'Pending Approval',
  APPROVED: 'Approved',
  PARTIALLY_APPROVED: 'Partially Approved',
  REJECTED: 'Rejected',
  REVISION_REQUIRED: 'Revision Required',
  REIMBURSEMENT_PENDING: 'Reimbursement Pending',
  PAID: 'Reimbursed (Paid)',
  CLOSED: 'Closed',
};

function getStatusColorClass(status: string): string {
  switch (status) {
    case 'APPROVED':
    case 'PAID':
    case 'CLOSED':
      return 'text-emerald-700 dark:text-emerald-400';
    case 'PARTIALLY_APPROVED':
    case 'REIMBURSEMENT_PENDING':
    case 'REVISION_REQUIRED':
      return 'text-amber-700 dark:text-amber-400';
    case 'REJECTED':
      return 'text-red-700 dark:text-red-400';
    case 'DRAFT':
      return 'text-slate-500 dark:text-slate-400';
    default:
      return 'text-blue-700 dark:text-blue-400';
  }
}

export const ExpenseWorkspace: React.FC<ExpenseWorkspaceProps> = ({
  initialTab = 'MY_EXPENSES',
  showTabsBar = true,
  allowedTabs,
}) => {
  const {
    currentUser,
    users,
    orders,
    staffExpenses,
    expenseCategories,
    expensePolicySettings,
    expenseCorrectionRequests,
    language,
    submitExpense,
    resolveExpense,
    submitDraftExpense,
    updateExpenseEntry,
    deleteExpenseEntry,
    reimburseExpense,
    requestExpenseCorrection,
    resolveExpenseCorrection,
    saveExpenseCategories,
    saveExpensePolicySettings,
  } = useApp();

  const isSuperAdmin = currentUser.role === 'SUPER_ADMIN';
  const isAdmin = isAdminRole(currentUser.role);
  const isBiller = currentUser.role === 'BILLER';
  const canApprove =
    isSuperAdmin ||
    isAdmin ||
    (isBiller && expensePolicySettings?.billerCanApproveSalesmanDelivery !== false);
  const canReimburse =
    isSuperAdmin ||
    isAdmin ||
    (isBiller && expensePolicySettings?.billerCanRecordReimbursement !== false);
  const canConfigure = isSuperAdmin || isAdmin;

  const availableTabs = useMemo<ExpenseWorkspaceTab[]>(() => {
    const defaults: ExpenseWorkspaceTab[] = ['SUBMIT', 'MY_EXPENSES'];
    if (canApprove) defaults.push('APPROVALS');
    if (canReimburse) defaults.push('REIMBURSEMENTS');
    if (canConfigure) defaults.push('CONFIG');
    defaults.push('REPORTS');
    return allowedTabs ? defaults.filter((t) => allowedTabs.includes(t)) : defaults;
  }, [canApprove, canReimburse, canConfigure, allowedTabs]);

  const [activeTab, setActiveTab] = useState<ExpenseWorkspaceTab>(
    availableTabs.includes(initialTab) ? initialTab : availableTabs[0] || 'MY_EXPENSES'
  );

  // Submit form state
  const myCategories = useMemo(
    () =>
      expenseCategories.filter(
        (c) => c.isActive && (isAdmin || c.applicableRoles.includes(currentUser.role))
      ),
    [expenseCategories, isAdmin, currentUser.role]
  );

  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [catCode, setCatCode] = useState<string>(myCategories[0]?.code || 'PETROL_FUEL');
  const [expDate, setExpDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [amount, setAmount] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [routeOrShopName, setRouteOrShopName] = useState<string>('');
  const [deliveryOrderRef, setDeliveryOrderRef] = useState<string>('');
  const [vehicleNumber, setVehicleNumber] = useState<string>('');
  const [kmDriven, setKmDriven] = useState<string>('');
  const [fuelLitres, setFuelLitres] = useState<string>('');
  const [fuelRatePerLitre, setFuelRatePerLitre] = useState<string>('104');
  const [paidTo, setPaidTo] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<string>('CASH');
  const [referenceNumber, setReferenceNumber] = useState<string>('');
  const [receiptPhotoUrl, setReceiptPhotoUrl] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err' | 'warn'; msg: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // List filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'DATE_DESC' | 'AMOUNT_DESC' | 'AMOUNT_ASC'>('DATE_DESC');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Modals
  const [previewExp, setPreviewExp] = useState<StaffExpenseEntry | null>(null);
  const [approvalModal, setApprovalModal] = useState<{
    exp: StaffExpenseEntry;
    action: 'APPROVE' | 'PARTIAL_APPROVE' | 'REJECT' | 'REQUEST_REVISION';
  } | null>(null);
  const [approvalAmt, setApprovalAmt] = useState('');
  const [approvalRemarks, setApprovalRemarks] = useState('');

  const [reimburseModal, setReimburseModal] = useState<StaffExpenseEntry | null>(null);
  const [reimburseAmt, setReimburseAmt] = useState('');
  const [reimburseMode, setReimburseMode] = useState('CASH');
  const [reimburseRef, setReimburseRef] = useState('');
  const [reimburseDate, setReimburseDate] = useState(new Date().toISOString().slice(0, 10));
  const [reimburseRemarks, setReimburseRemarks] = useState('');
  const [closeAfterPay, setCloseAfterPay] = useState(true);

  const [corrModal, setCorrModal] = useState<StaffExpenseEntry | null>(null);
  const [corrReason, setCorrReason] = useState('');
  const [corrAmount, setCorrAmount] = useState('');
  const [corrDesc, setCorrDesc] = useState('');

  // Admin new category state
  const [newCatName, setNewCatName] = useState('');
  const [newCatHindi, setNewCatHindi] = useState('');
  const [newCatLimit, setNewCatLimit] = useState('1500');
  const [newCatReceipt, setNewCatReceipt] = useState(true);
  const [newCatRoles, setNewCatRoles] = useState<UserRole[]>(['SALESMAN', 'DELIVERY_BOY', 'BILLER']);

  // Limit edit state
  const [limitUserId, setLimitUserId] = useState<string>('');
  const [empDaily, setEmpDaily] = useState('1500');
  const [empWeekly, setEmpWeekly] = useState('6000');
  const [empMonthly, setEmpMonthly] = useState('18000');

  // Report state
  const [reportPreset, setReportPreset] = useState<
    | 'EMPLOYEE_WISE'
    | 'CATEGORY_WISE'
    | 'DAILY'
    | 'MONTHLY'
    | 'APPROVED'
    | 'REJECTED'
    | 'PENDING'
    | 'REIMBURSEMENT'
    | 'FUEL_VS_KM'
  >('EMPLOYEE_WISE');

  const selectedCategory = useMemo(
    () =>
      myCategories.find((c) => c.code === catCode) ||
      expenseCategories.find((c) => c.code === catCode) ||
      myCategories[0],
    [myCategories, expenseCategories, catCode]
  );

  const today = new Date().toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);

  // My cap calculation
  const myPolicyCaps = useMemo(() => {
    const empCap = expensePolicySettings?.employeeLimits?.[currentUser.id];
    const roleCap = expensePolicySettings?.roleLimits?.[currentUser.role];
    const dailyMax = empCap?.dailyLimit ?? roleCap?.dailyLimit ?? 5000;
    const monthlyMax = empCap?.monthlyLimit ?? roleCap?.monthlyLimit ?? 60000;

    const myActive = staffExpenses.filter(
      (e) => e.userId === currentUser.id && !['REJECTED', 'DRAFT'].includes(e.status)
    );
    const usedToday = myActive.filter((e) => e.date === today).reduce((s, e) => s + e.amount, 0);
    const usedMonth = myActive
      .filter((e) => e.date.slice(0, 7) === currentMonth)
      .reduce((s, e) => s + e.amount, 0);
    return { dailyMax, monthlyMax, usedToday, usedMonth };
  }, [expensePolicySettings, currentUser.id, currentUser.role, staffExpenses, today, currentMonth]);

  const handleReceiptFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setFormMsg({ type: 'err', msg: 'Receipt file must be under 4MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReceiptPhotoUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetForm = () => {
    setEditingDraftId(null);
    setAmount('');
    setDescription('');
    setRouteOrShopName('');
    setDeliveryOrderRef('');
    setKmDriven('');
    setFuelLitres('');
    setPaidTo('');
    setReferenceNumber('');
    setReceiptPhotoUrl('');
    setNotes('');
  };

  const handleSaveOrSubmit = async (isDraft: boolean) => {
    setFormMsg(null);
    const numAmt = Number(amount || 0);
    if (!numAmt || numAmt <= 0 || !description.trim()) {
      setFormMsg({
        type: 'err',
        msg:
          language === 'hi'
            ? 'खर्च की राशि (₹) और विवरण दर्ज करना अनिवार्य है।'
            : 'Valid amount (₹) and description are required.',
      });
      return;
    }
    if (!isDraft && selectedCategory?.requireReceipt && !receiptPhotoUrl.trim()) {
      setFormMsg({
        type: 'err',
        msg:
          language === 'hi'
            ? `${selectedCategory.nameHi || selectedCategory.nameEn} श्रेणी के लिए रसीद (Receipt Photo/Bill) अपलोड करना अनिवार्य है।`
            : `Receipt upload is mandatory for "${selectedCategory.nameEn}".`,
      });
      return;
    }

    setSubmitting(true);
    if (editingDraftId) {
      const upd = await updateExpenseEntry(editingDraftId, {
        category: selectedCategory?.code || catCode,
        categoryLabel: selectedCategory?.nameEn || catCode,
        date: expDate,
        amount: numAmt,
        description: description.trim(),
        routeOrShopName: routeOrShopName.trim() || undefined,
        deliveryOrderRef: deliveryOrderRef.trim() || undefined,
        vehicleNumber: vehicleNumber.trim() || undefined,
        kmDriven: kmDriven ? Number(kmDriven) : undefined,
        fuelLitres: fuelLitres ? Number(fuelLitres) : undefined,
        fuelRatePerLitre: fuelRatePerLitre ? Number(fuelRatePerLitre) : undefined,
        paidTo: paidTo.trim() || undefined,
        paymentMode,
        referenceNumber: referenceNumber.trim() || undefined,
        receiptPhotoUrl: receiptPhotoUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      if (!upd.success) {
        setSubmitting(false);
        setFormMsg({ type: 'err', msg: upd.error || 'Update failed' });
        return;
      }
      if (!isDraft) {
        const subRes = await submitDraftExpense(editingDraftId);
        setSubmitting(false);
        if (!subRes.success) {
          setFormMsg({ type: 'err', msg: subRes.error || 'Submit failed' });
          return;
        }
      } else {
        setSubmitting(false);
      }
      setFormMsg({ type: 'ok', msg: isDraft ? 'Draft updated.' : 'Draft submitted for approval.' });
      resetForm();
      setActiveTab('MY_EXPENSES');
      return;
    }

    const res = await submitExpense({
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      category: selectedCategory?.code || catCode,
      categoryLabel: selectedCategory?.nameEn || catCode,
      date: expDate,
      amount: numAmt,
      description: description.trim(),
      routeOrShopName: routeOrShopName.trim() || undefined,
      deliveryOrderRef: deliveryOrderRef.trim() || undefined,
      vehicleNumber: vehicleNumber.trim() || undefined,
      kmDriven: kmDriven ? Number(kmDriven) : undefined,
      fuelLitres: fuelLitres ? Number(fuelLitres) : undefined,
      fuelRatePerLitre: fuelRatePerLitre ? Number(fuelRatePerLitre) : undefined,
      paidTo: paidTo.trim() || undefined,
      paymentMode,
      referenceNumber: referenceNumber.trim() || undefined,
      receiptPhotoUrl: receiptPhotoUrl.trim() || undefined,
      notes: notes.trim() || undefined,
      isDraft,
    });
    setSubmitting(false);
    if (!res.success) {
      setFormMsg({ type: 'err', msg: res.error || 'Submission failed' });
      return;
    }
    if (res.expense?.isDuplicateWarning) {
      setFormMsg({
        type: 'warn',
        msg: 'Expense saved with Duplicate Warning flag (same date & similar amount detected).',
      });
    } else {
      setFormMsg({
        type: 'ok',
        msg: isDraft
          ? language === 'hi'
            ? 'खर्च ड्राफ्ट के रूप में सहेजा गया।'
            : 'Expense saved as Draft.'
          : language === 'hi'
          ? 'खर्च अनुमोदन हेतु सफलतापूर्वक सबमिट हो गया।'
          : 'Expense submitted for approval.',
      });
    }
    resetForm();
  };

  const myExpensesList = useMemo(
    () => staffExpenses.filter((e) => e.userId === currentUser.id),
    [staffExpenses, currentUser.id]
  );

  const canResolveItem = (exp: StaffExpenseEntry): { allowed: boolean; reason?: string } => {
    if (exp.userId === currentUser.id && !isSuperAdmin) {
      return { allowed: false, reason: 'Self-approval blocked' };
    }
    if (isSuperAdmin) return { allowed: true };
    if (isAdmin) {
      if (isAdminRole(exp.role)) {
        return { allowed: false, reason: 'Super Admin required for Admin expenses' };
      }
      return { allowed: true };
    }
    if (isBiller) {
      if (!['SALESMAN', 'DELIVERY_BOY', 'PACKER'].includes(exp.role)) {
        return { allowed: false, reason: 'Admin required for Biller/Admin expenses' };
      }
      return { allowed: true };
    }
    return { allowed: false, reason: 'Insufficient role' };
  };

  const filterAndSort = (list: StaffExpenseEntry[]) => {
    const q = searchQuery.trim().toLowerCase();
    return list
      .filter((e) => {
        if (statusFilter !== 'ALL' && e.status !== statusFilter) return false;
        if (roleFilter !== 'ALL' && e.role !== roleFilter) return false;
        if (!q) return true;
        return (
          (e.expenseNumber || e.id).toLowerCase().includes(q) ||
          e.userName.toLowerCase().includes(q) ||
          (e.categoryLabel || e.category).toLowerCase().includes(q) ||
          e.description.toLowerCase().includes(q) ||
          (e.vehicleNumber || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'AMOUNT_DESC') return b.amount - a.amount;
        if (sortBy === 'AMOUNT_ASC') return a.amount - b.amount;
        return b.date.localeCompare(a.date);
      });
  };

  const activeList = useMemo(() => {
    if (activeTab === 'MY_EXPENSES') return filterAndSort(myExpensesList);
    if (activeTab === 'APPROVALS') {
      return filterAndSort(
        staffExpenses.filter((e) =>
          statusFilter === 'ALL'
            ? true
            : e.status === statusFilter
        )
      );
    }
    if (activeTab === 'REIMBURSEMENTS') {
      return filterAndSort(
        staffExpenses.filter((e) =>
          ['APPROVED', 'PARTIALLY_APPROVED', 'REIMBURSEMENT_PENDING', 'PAID', 'CLOSED'].includes(e.status)
        )
      );
    }
    return filterAndSort(staffExpenses);
  }, [activeTab, myExpensesList, staffExpenses, searchQuery, statusFilter, roleFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(activeList.length / pageSize));
  const pagedList = activeList.slice((page - 1) * pageSize, page * pageSize);

  const pendingApprovalsCount = useMemo(
    () =>
      staffExpenses.filter(
        (e) =>
          (e.status === 'PENDING' || e.status === 'PENDING_APPROVAL') &&
          canResolveItem(e).allowed
      ).length,
    [staffExpenses, currentUser.id, currentUser.role]
  );

  const pendingReimburseCount = useMemo(
    () =>
      staffExpenses.filter(
        (e) =>
          ['APPROVED', 'PARTIALLY_APPROVED', 'REIMBURSEMENT_PENDING'].includes(e.status) &&
          (e.pendingAmount ?? Math.max(0, (e.approvedAmount ?? e.amount) - (e.paidAmount || 0))) > 0
      ).length,
    [staffExpenses]
  );

  const handleConfirmApproval = async () => {
    if (!approvalModal) return;
    const { exp, action } = approvalModal;
    const res = await resolveExpense(exp.id, action, {
      approvedAmount: action === 'PARTIAL_APPROVE' ? Number(approvalAmt || 0) : undefined,
      remarks: approvalRemarks.trim(),
    });
    if (!res.success) {
      setFormMsg({ type: 'err', msg: res.error || 'Action failed' });
    } else {
      setFormMsg({ type: 'ok', msg: `Expense ${exp.expenseNumber || exp.id} updated.` });
    }
    setApprovalModal(null);
    setApprovalRemarks('');
    setApprovalAmt('');
  };

  const handleConfirmReimburse = async () => {
    if (!reimburseModal) return;
    const res = await reimburseExpense(reimburseModal.id, {
      paidAmount: Number(reimburseAmt || 0),
      paymentMode: reimburseMode,
      paymentReference: reimburseRef.trim() || undefined,
      paymentDate: reimburseDate,
      remarks: reimburseRemarks.trim() || undefined,
      closeExpense: closeAfterPay,
    });
    if (!res.success) {
      setFormMsg({ type: 'err', msg: res.error || 'Reimbursement failed' });
    } else {
      setFormMsg({ type: 'ok', msg: `Reimbursement recorded for ${reimburseModal.expenseNumber || reimburseModal.id}.` });
    }
    setReimburseModal(null);
    setReimburseRef('');
    setReimburseRemarks('');
  };

  const handleSubmitCorrection = async () => {
    if (!corrModal) return;
    const res = await requestExpenseCorrection(corrModal.id, {
      reason: corrReason.trim(),
      requestedAmount: corrAmount ? Number(corrAmount) : undefined,
      requestedDescription: corrDesc.trim() || undefined,
    });
    if (!res.success) {
      setFormMsg({ type: 'err', msg: res.error || 'Correction request failed' });
    } else {
      setFormMsg({ type: 'ok', msg: 'Correction request sent for approval.' });
    }
    setCorrModal(null);
    setCorrReason('');
    setCorrAmount('');
    setCorrDesc('');
  };

  // Report aggregation (no double counting)
  const reportRows = useMemo(() => {
    const scope = isAdmin || canApprove ? staffExpenses : myExpensesList;
    if (reportPreset === 'EMPLOYEE_WISE') {
      const map = new Map<string, { name: string; role: string; count: number; claimed: number; approved: number; paid: number; pending: number }>();
      for (const e of scope) {
        if (e.status === 'DRAFT') continue;
        const cur = map.get(e.userId) || { name: e.userName, role: e.role, count: 0, claimed: 0, approved: 0, paid: 0, pending: 0 };
        cur.count += 1;
        cur.claimed += e.amount;
        const appAmt = ['APPROVED', 'PARTIALLY_APPROVED', 'REIMBURSEMENT_PENDING', 'PAID', 'CLOSED'].includes(e.status)
          ? (e.approvedAmount ?? e.amount)
          : 0;
        cur.approved += appAmt;
        cur.paid += e.paidAmount || 0;
        cur.pending += e.pendingAmount ?? Math.max(0, appAmt - (e.paidAmount || 0));
        map.set(e.userId, cur);
      }
      return Array.from(map.values());
    }
    if (reportPreset === 'CATEGORY_WISE') {
      const map = new Map<string, { name: string; count: number; claimed: number; approved: number; paid: number }>();
      for (const e of scope) {
        if (e.status === 'DRAFT') continue;
        const k = e.categoryLabel || e.category;
        const cur = map.get(k) || { name: k, count: 0, claimed: 0, approved: 0, paid: 0 };
        cur.count += 1;
        cur.claimed += e.amount;
        const appAmt = ['APPROVED', 'PARTIALLY_APPROVED', 'REIMBURSEMENT_PENDING', 'PAID', 'CLOSED'].includes(e.status)
          ? (e.approvedAmount ?? e.amount)
          : 0;
        cur.approved += appAmt;
        cur.paid += e.paidAmount || 0;
        map.set(k, cur);
      }
      return Array.from(map.values());
    }
    return scope;
  }, [reportPreset, staffExpenses, myExpensesList, isAdmin, canApprove]);

  const exportCsv = () => {
    const rows = [
      ['Expense #', 'Date', 'Employee', 'Role', 'Category', 'Claimed', 'Approved', 'Paid', 'Pending', 'Status', 'Reimbursement'].join(','),
      ...activeList.map((e) =>
        [
          e.expenseNumber || e.id,
          e.date,
          `"${e.userName.replace(/"/g, '""')}"`,
          e.role,
          `"${(e.categoryLabel || e.category).replace(/"/g, '""')}"`,
          e.amount,
          e.approvedAmount ?? 0,
          e.paidAmount ?? 0,
          e.pendingAmount ?? 0,
          e.status,
          e.reimbursementStatus || 'PENDING',
        ].join(',')
      ),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monika-expenses-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {showTabsBar && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2 flex flex-wrap items-center gap-1.5">
          {availableTabs.map((tab) => {
            const labels: Record<ExpenseWorkspaceTab, string> = {
              SUBMIT: language === 'hi' ? 'नया खर्च दर्ज करें' : 'Submit Expense',
              MY_EXPENSES: language === 'hi' ? 'मेरे खर्च' : 'My Expenses',
              APPROVALS: `${language === 'hi' ? 'खर्च अनुमोदन' : 'Approval Centre'} (${pendingApprovalsCount})`,
              REIMBURSEMENTS: `${language === 'hi' ? 'रीइम्बर्समेंट भुगतान' : 'Reimbursements'} (${pendingReimburseCount})`,
              CONFIG: language === 'hi' ? 'नियम व श्रेणियाँ' : 'Categories & Limits',
              REPORTS: language === 'hi' ? 'खर्च रिपोर्ट्स' : 'Expense Reports',
            };
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setActiveTab(tab);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === tab
                    ? 'bg-slate-900 text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {labels[tab]}
              </button>
            );
          })}
        </div>
      )}

      {formMsg && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-2 ${
            formMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200'
              : formMsg.type === 'warn'
              ? 'bg-amber-50 border-amber-200 text-amber-800 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200'
              : 'bg-red-50 border-red-200 text-red-800 dark:bg-red-950/40 dark:border-red-800 dark:text-red-200'
          }`}
        >
          <span>{formMsg.msg}</span>
          <button type="button" onClick={() => setFormMsg(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {/* SUBMIT EXPENSE FORM */}
      {activeTab === 'SUBMIT' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingDraftId
                  ? language === 'hi'
                    ? 'ड्राफ्ट / संशोधित खर्च अपडेट करें'
                    : 'Update Draft / Revision Expense'
                  : language === 'hi'
                  ? 'नया व्यावसायिक खर्च दर्ज करें'
                  : 'Submit Operational Expense'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentUser.name} · {currentUser.role} · {currentUser.employeeId || currentUser.id}
              </p>
            </div>
            <div className="flex items-center gap-6 text-xs font-mono tabular-nums">
              <div>
                <p className="text-slate-500">{language === 'hi' ? 'आज की सीमा' : 'Daily Cap'}</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  ₹{myPolicyCaps.usedToday} / ₹{myPolicyCaps.dailyMax}
                </p>
              </div>
              <div>
                <p className="text-slate-500">{language === 'hi' ? 'मासिक सीमा' : 'Monthly Cap'}</p>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  ₹{myPolicyCaps.usedMonth} / ₹{myPolicyCaps.monthlyMax}
                </p>
              </div>
            </div>
          </div>

          {currentUser.role === 'PACKER' && !expensePolicySettings?.packerExpenseEnabled ? (
            <div className="p-4 rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200">
              {language === 'hi'
                ? 'Packer खर्च सुविधा Admin द्वारा बंद की गई है।'
                : 'Packer expense submission is currently disabled by Admin.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'खर्च श्रेणी *' : 'Expense Category *'}
                </label>
                <select
                  value={catCode}
                  onChange={(e) => setCatCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {myCategories.map((c) => (
                    <option key={c.code} value={c.code}>
                      {language === 'hi' ? c.nameHi : c.nameEn} (Max ₹{c.maxLimitPerClaim}
                      {c.requireReceipt ? ' · Receipt Req' : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'खर्च की तारीख *' : 'Expense Date *'}
                </label>
                <input
                  type="date"
                  value={expDate}
                  onChange={(e) => setExpDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'राशि (₹) *' : 'Amount (₹) *'}
                </label>
                <input
                  type="number"
                  min="1"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 450"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                />
              </div>

              {(selectedCategory?.isFuelCategory || catCode === 'PETROL_FUEL' || catCode === 'FUEL') && (
                <>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'hi' ? 'वाहन नंबर' : 'Vehicle Number'}
                    </label>
                    <input
                      type="text"
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                      placeholder="RJ-14-XX-1234"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {language === 'hi' ? 'तय दूरी (KM)' : 'KM Driven'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={kmDriven}
                      onChange={(e) => setKmDriven(e.target.value)}
                      placeholder="e.g. 48"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'hi' ? 'लीटर' : 'Litres'}
                      </label>
                      <input
                        type="number"
                        step="0.1"
                        value={fuelLitres}
                        onChange={(e) => {
                          setFuelLitres(e.target.value);
                          const l = Number(e.target.value || 0);
                          const r = Number(fuelRatePerLitre || 0);
                          if (l > 0 && r > 0 && !amount) setAmount(String(Math.round(l * r)));
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {language === 'hi' ? 'दर/लीटर' : 'Rate/L'}
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={fuelRatePerLitre}
                        onChange={(e) => setFuelRatePerLitre(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'रूट / गाँव / दुकान का नाम' : 'Route / Village / Shop Name'}
                </label>
                <input
                  type="text"
                  value={routeOrShopName}
                  onChange={(e) => setRouteOrShopName(e.target.value)}
                  placeholder="e.g. Shahpura Beat"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'संबंधित ऑर्डर नंबर (वैकल्पिक)' : 'Related Order Ref (Optional)'}
                </label>
                <select
                  value={deliveryOrderRef}
                  onChange={(e) => setDeliveryOrderRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">-- None --</option>
                  {orders.slice(0, 40).map((o) => (
                    <option key={o.id} value={o.orderNumber}>
                      {o.orderNumber} · {o.retailerName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'भुगतान माध्यम व प्राप्तकर्ता' : 'Payment Mode & Paid To'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="CARD">Card</option>
                  </select>
                  <input
                    type="text"
                    value={paidTo}
                    onChange={(e) => setPaidTo(e.target.value)}
                    placeholder="Paid To"
                    className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'खर्च विवरण *' : 'Description / Reason *'}
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={language === 'hi' ? 'पूरा कारण लिखें...' : 'Full operational reason...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {language === 'hi' ? 'रसीद / बिल फोटो' : 'Receipt Photo / Bill'}
                  {selectedCategory?.requireReceipt ? ' *' : ''}
                </label>
                <input
                  type="file"
                  accept="image/*,.pdf"
                  onChange={handleReceiptFile}
                  className="w-full text-[11px] file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200"
                />
                {receiptPhotoUrl && (
                  <p className="text-[11px] text-emerald-600 mt-1">Receipt attached ({Math.round(receiptPhotoUrl.length / 1024)} KB)</p>
                )}
              </div>

              <div className="md:col-span-3 flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                {editingDraftId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSaveOrSubmit(true)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  {language === 'hi' ? 'ड्राफ्ट सहेजें' : 'Save as Draft'}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSaveOrSubmit(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50"
                >
                  <PlusCircle className="w-3.5 h-3.5" />
                  <span>{language === 'hi' ? 'खर्च सबमिट करें' : 'Submit Expense'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* LIST VIEWS (MY_EXPENSES / APPROVALS / REIMBURSEMENTS) */}
      {(activeTab === 'MY_EXPENSES' || activeTab === 'APPROVALS' || activeTab === 'REIMBURSEMENTS') && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[180px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder={language === 'hi' ? 'खर्च #, नाम, श्रेणी खोजें...' : 'Search expense #, staff, category...'}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="ALL">All Status</option>
                <option value="DRAFT">Draft</option>
                <option value="PENDING_APPROVAL">Pending Approval</option>
                <option value="APPROVED">Approved</option>
                <option value="PARTIALLY_APPROVED">Partially Approved</option>
                <option value="REJECTED">Rejected</option>
                <option value="REVISION_REQUIRED">Revision Required</option>
                <option value="REIMBURSEMENT_PENDING">Reimbursement Pending</option>
                <option value="PAID">Paid</option>
                <option value="CLOSED">Closed</option>
              </select>
              {activeTab !== 'MY_EXPENSES' && (
                <select
                  value={roleFilter}
                  onChange={(e) => {
                    setRoleFilter(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="ALL">All Roles</option>
                  <option value="SALESMAN">Salesman</option>
                  <option value="DELIVERY_BOY">Delivery Boy</option>
                  <option value="PACKER">Packer</option>
                  <option value="BILLER">Biller</option>
                  <option value="ADMIN">Admin</option>
                </select>
              )}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="DATE_DESC">Newest Date</option>
                <option value="AMOUNT_DESC">Amount High-Low</option>
                <option value="AMOUNT_ASC">Amount Low-High</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Pending Correction Requests Queue (for Approvers) */}
          {activeTab === 'APPROVALS' && canApprove && expenseCorrectionRequests.some((c) => c.status === 'PENDING') && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5">
              <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {language === 'hi' ? 'लंबित खर्च सुधार अनुरोध' : 'Pending Expense Correction Requests'}
              </h4>
              {expenseCorrectionRequests
                .filter((c) => c.status === 'PENDING')
                .map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {c.expenseNumber || c.expenseId} · {c.requestedByName} ({c.requestedByRole})
                      </p>
                      <p className="text-slate-600 dark:text-slate-400">
                        Reason: {c.reason} {c.requestedAmount ? `· Req ₹${c.requestedAmount}` : ''}
                      </p>
                    </div>
                    {c.requestedById !== currentUser.id && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => resolveExpenseCorrection(c.id, 'APPROVE', 'Correction permitted')}
                          className="px-3 py-1.5 rounded-md bg-emerald-600 text-white font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => resolveExpenseCorrection(c.id, 'REJECT', 'Rejected')}
                          className="px-3 py-1.5 rounded-md border border-red-300 text-red-700 dark:text-red-400 font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          )}

          {/* Main Expense Table */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="md:hidden divide-y divide-slate-200 dark:divide-slate-800">
              {pagedList.map((e) => (
                <div key={e.id} className="p-3.5 space-y-2 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-slate-900 dark:text-slate-100">{e.expenseNumber || e.id}</div>
                      <div className="font-bold text-slate-800 dark:text-slate-200 truncate">{e.userName} ({e.role})</div>
                      <div className="text-[11px] text-slate-500 truncate">{e.categoryLabel || e.category} · {e.date}</div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="font-black text-slate-900 dark:text-slate-100">₹{e.amount.toLocaleString('en-IN')}</div>
                      <span className="text-[10px] font-bold text-indigo-700 dark:text-indigo-400">{e.status}</span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-slate-500 truncate">{e.description}</span>
                    <button
                      type="button"
                      onClick={() => setPreviewExp(e)}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> View
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Expense # / Date</th>
                    <th className="px-3.5 py-2.5 font-semibold">Employee</th>
                    <th className="px-3.5 py-2.5 font-semibold">Category & Details</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Claimed</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Approved / Paid</th>
                    <th className="px-3.5 py-2.5 font-semibold">Approval & Payout</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {pagedList.map((e) => {
                    const resolverCheck = canResolveItem(e);
                    const isPending = e.status === 'PENDING' || e.status === 'PENDING_APPROVAL';
                    const isOwner = e.userId === currentUser.id;
                    const canDirectEdit = isOwner && (e.status === 'DRAFT' || e.status === 'REVISION_REQUIRED');
                    const canReimbThis =
                      canReimburse &&
                      (e.userId !== currentUser.id || isAdmin) &&
                      ['APPROVED', 'PARTIALLY_APPROVED', 'REIMBURSEMENT_PENDING'].includes(e.status) &&
                      (e.pendingAmount ?? Math.max(0, (e.approvedAmount ?? e.amount) - (e.paidAmount || 0))) > 0;

                    return (
                      <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="px-3.5 py-2.5 font-mono tabular-nums whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{e.expenseNumber || e.id}</div>
                          <div className="text-[11px] text-slate-500">{e.date}</div>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{e.userName}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {e.role} {e.employeeId ? `· ${e.employeeId}` : ''}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 max-w-xs">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{e.categoryLabel || e.category}</div>
                          <div className="text-[11px] text-slate-500 truncate">{e.description}</div>
                          {(e.vehicleNumber || e.kmDriven) && (
                            <div className="text-[11px] font-mono text-slate-500 flex items-center gap-1 mt-0.5">
                              <Fuel className="w-3 h-3" />
                              <span>
                                {e.vehicleNumber || '-'} · {e.kmDriven || 0} km
                                {e.fuelLitres ? ` · ${e.fuelLitres}L` : ''}
                              </span>
                            </div>
                          )}
                          {e.isDuplicateWarning && (
                            <div className="text-[11px] text-amber-600 font-medium mt-0.5 flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> Duplicate date/amount check
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          ₹{e.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          <div>App: ₹{(e.approvedAmount ?? 0).toLocaleString('en-IN')}</div>
                          <div className="text-[11px] text-slate-500">
                            Paid: ₹{(e.paidAmount ?? 0).toLocaleString('en-IN')} · Due: ₹{(e.pendingAmount ?? 0).toLocaleString('en-IN')}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className={`font-semibold ${getStatusColorClass(e.status)}`}>
                            {EXPENSE_STATUS_LABEL[e.status] || e.status}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            Payout: {e.reimbursementStatus || 'PENDING'}
                          </div>
                          {(e.rejectionReason || e.revisionNote) && (
                            <div className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">
                              {e.rejectionReason || e.revisionNote}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap space-x-1">
                          <button
                            type="button"
                            onClick={() => setPreviewExp(e)}
                            className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title="View Receipt & Audit"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {canDirectEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingDraftId(e.id);
                                  setCatCode(e.category);
                                  setExpDate(e.date);
                                  setAmount(String(e.amount));
                                  setDescription(e.description);
                                  setRouteOrShopName(e.routeOrShopName || '');
                                  setVehicleNumber(e.vehicleNumber || '');
                                  setKmDriven(e.kmDriven ? String(e.kmDriven) : '');
                                  setFuelLitres(e.fuelLitres ? String(e.fuelLitres) : '');
                                  setPaidTo(e.paidTo || '');
                                  setPaymentMode(e.paymentMode || 'CASH');
                                  setReceiptPhotoUrl(e.receiptPhotoUrl || '');
                                  setActiveTab('SUBMIT');
                                }}
                                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-blue-600 hover:bg-blue-50"
                                title="Edit Draft"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              {e.status === 'DRAFT' && (
                                <button
                                  type="button"
                                  onClick={() => deleteExpenseEntry(e.id)}
                                  className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-red-600 hover:bg-red-50"
                                  title="Delete Draft"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}

                          {isOwner && !canDirectEdit && e.status !== 'CLOSED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setCorrModal(e);
                                setCorrAmount(String(e.amount));
                                setCorrDesc(e.description);
                              }}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Req Correction
                            </button>
                          )}

                          {activeTab === 'APPROVALS' && isPending && resolverCheck.allowed && (
                            <>
                              <button
                                type="button"
                                onClick={() => setApprovalModal({ exp: e, action: 'APPROVE' })}
                                className="px-2 py-1 rounded bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setApprovalAmt(String(e.amount));
                                  setApprovalModal({ exp: e, action: 'PARTIAL_APPROVE' });
                                }}
                                className="px-2 py-1 rounded bg-amber-600 text-white text-[11px] font-semibold hover:bg-amber-700"
                              >
                                Partial
                              </button>
                              <button
                                type="button"
                                onClick={() => setApprovalModal({ exp: e, action: 'REJECT' })}
                                className="px-2 py-1 rounded bg-red-600 text-white text-[11px] font-semibold hover:bg-red-700"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => setApprovalModal({ exp: e, action: 'REQUEST_REVISION' })}
                                className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium"
                              >
                                Revision
                              </button>
                            </>
                          )}

                          {activeTab === 'APPROVALS' && isPending && !resolverCheck.allowed && (
                            <span className="text-[11px] text-slate-400 italic">{resolverCheck.reason}</span>
                          )}

                          {canReimbThis && (
                            <button
                              type="button"
                              onClick={() => {
                                setReimburseModal(e);
                                setReimburseAmt(
                                  String(
                                    e.pendingAmount ??
                                      Math.max(0, (e.approvedAmount ?? e.amount) - (e.paidAmount || 0))
                                  )
                                );
                              }}
                              className="px-2.5 py-1 rounded bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-semibold"
                            >
                              Record Payout
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {pagedList.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                        {language === 'hi' ? 'कोई खर्च रिकॉर्ड नहीं मिला।' : 'No matching expense records found.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-mono tabular-nums">
                  Page {page} / {totalPages} ({activeList.length} records)
                </span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40"
                  >
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADMIN EXPENSE CONFIG & LIMITS */}
      {activeTab === 'CONFIG' && canConfigure && (
        <div className="space-y-5">
          {/* Hierarchy & Feature Toggles */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-blue-600" />
              <span>{language === 'hi' ? 'खर्च अनुमोदन पदानुक्रम व नियम' : 'Expense Policy & Approval Hierarchy'}</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(expensePolicySettings?.packerExpenseEnabled)}
                  onChange={(e) => saveExpensePolicySettings({ packerExpenseEnabled: e.target.checked })}
                  className="mt-0.5 w-4 h-4"
                />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Enable Packer Expenses</p>
                  <p className="text-slate-500 mt-0.5">Shows My Expenses menu & allows Packer expense submission.</p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={expensePolicySettings?.billerCanApproveSalesmanDelivery !== false}
                  onChange={(e) => saveExpensePolicySettings({ billerCanApproveSalesmanDelivery: e.target.checked })}
                  className="mt-0.5 w-4 h-4"
                />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Biller Approves Salesman/Delivery</p>
                  <p className="text-slate-500 mt-0.5">Allows Biller to review Salesman & Delivery expenses.</p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={expensePolicySettings?.billerCanRecordReimbursement !== false}
                  onChange={(e) => saveExpensePolicySettings({ billerCanRecordReimbursement: e.target.checked })}
                  className="mt-0.5 w-4 h-4"
                />
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">Biller Records Reimbursements</p>
                  <p className="text-slate-500 mt-0.5">Allows authorized Biller to record Cash/UPI payouts.</p>
                </div>
              </label>
            </div>
          </div>

          {/* Per-Employee Expense Limits */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {language === 'hi' ? 'कर्मचारी दैनिक / साप्ताहिक / मासिक सीमा' : 'Employee Daily / Weekly / Monthly Cap Override'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs items-end">
              <div>
                <label className="block text-slate-500 mb-1">Employee</label>
                <select
                  value={limitUserId}
                  onChange={(e) => setLimitUserId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">-- Select Staff --</option>
                  {users
                    .filter((u) => u.role !== 'RETAILER' && u.role !== 'SUPER_ADMIN')
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} ({u.role})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Daily Max (₹)</label>
                <input type="number" value={empDaily} onChange={(e) => setEmpDaily(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Weekly Max (₹)</label>
                <input type="number" value={empWeekly} onChange={(e) => setEmpWeekly(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Monthly Max (₹)</label>
                <input type="number" value={empMonthly} onChange={(e) => setEmpMonthly(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <button
                type="button"
                disabled={!limitUserId}
                onClick={async () => {
                  if (!limitUserId) return;
                  const res = await saveExpensePolicySettings({
                    employeeLimits: {
                      ...(expensePolicySettings?.employeeLimits || {}),
                      [limitUserId]: {
                        dailyLimit: Number(empDaily || 0),
                        weeklyLimit: Number(empWeekly || 0),
                        monthlyLimit: Number(empMonthly || 0),
                      },
                    },
                  });
                  setFormMsg(res.success ? { type: 'ok', msg: 'Employee expense limits saved.' } : { type: 'err', msg: res.error || 'Failed' });
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold disabled:opacity-40"
              >
                Save Cap
              </button>
            </div>
          </div>

          {/* Expense Categories Management */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {language === 'hi' ? 'खर्च श्रेणियाँ (सक्रिय / रसीद नियम / सीमा)' : 'Expense Categories & Receipt Controls'}
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 text-xs items-end pb-3 border-b border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-slate-500 mb-1">Category Name</label>
                <input type="text" value={newCatName} onChange={(e) => setNewCatName(e.target.value)} placeholder="e.g. Gate Pass Fee" className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Hindi Name</label>
                <input type="text" value={newCatHindi} onChange={(e) => setNewCatHindi(e.target.value)} placeholder="गेट पास शुल्क" className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <div>
                <label className="block text-slate-500 mb-1">Max Limit / Entry (₹)</label>
                <input type="number" value={newCatLimit} onChange={(e) => setNewCatLimit(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <label className="flex items-center gap-2 py-2">
                <input type="checkbox" checked={newCatReceipt} onChange={(e) => setNewCatReceipt(e.target.checked)} />
                <span>Require Receipt</span>
              </label>
              <button
                type="button"
                onClick={async () => {
                  if (!newCatName.trim()) return;
                  const code = newCatName.trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_');
                  const cat: ExpenseCategoryConfig = {
                    id: `ec-${Date.now()}`,
                    code,
                    nameEn: newCatName.trim(),
                    nameHi: newCatHindi.trim() || newCatName.trim(),
                    applicableRoles: newCatRoles,
                    maxLimitPerClaim: Number(newCatLimit || 1000),
                    requireReceipt: newCatReceipt,
                    isActive: true,
                  };
                  const res = await saveExpenseCategories({ category: cat });
                  if (res.success) {
                    setNewCatName('');
                    setNewCatHindi('');
                    setFormMsg({ type: 'ok', msg: `Category "${cat.nameEn}" added.` });
                  }
                }}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold"
              >
                + Add Category
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Category</th>
                    <th className="px-3 py-2 font-semibold">Allowed Roles</th>
                    <th className="px-3 py-2 font-semibold text-right">Max / Entry</th>
                    <th className="px-3 py-2 font-semibold">Receipt Mandatory</th>
                    <th className="px-3 py-2 font-semibold">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {expenseCategories.map((c) => (
                    <tr key={c.id}>
                      <td className="px-3 py-2">
                        <span className="font-semibold">{c.nameEn}</span>
                        <span className="text-slate-400 ml-1.5">({c.nameHi})</span>
                      </td>
                      <td className="px-3 py-2 text-[11px] font-mono text-slate-500">{c.applicableRoles.join(', ')}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">₹{c.maxLimitPerClaim}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => saveExpenseCategories({ category: { ...c, requireReceipt: !c.requireReceipt } })}
                          className="underline text-blue-600"
                        >
                          {c.requireReceipt ? 'Yes (Required)' : 'No (Optional)'}
                        </button>
                      </td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => saveExpenseCategories({ category: { ...c, isActive: !c.isActive } })}
                          className={`font-semibold ${c.isActive ? 'text-emerald-600' : 'text-red-600'}`}
                        >
                          {c.isActive ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* EXPENSE REPORTS */}
      {activeTab === 'REPORTS' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['EMPLOYEE_WISE', 'Employee-wise'],
                  ['CATEGORY_WISE', 'Category-wise'],
                  ['DAILY', 'Daily'],
                  ['MONTHLY', 'Monthly'],
                  ['APPROVED', 'Approved'],
                  ['REJECTED', 'Rejected'],
                  ['PENDING', 'Pending Approval'],
                  ['REIMBURSEMENT', 'Paid / Unpaid Reimbursement'],
                  ['FUEL_VS_KM', 'Fuel vs KM Audit'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReportPreset(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium ${
                    reportPreset === key
                      ? 'bg-slate-900 text-white dark:bg-blue-600'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            {reportPreset === 'EMPLOYEE_WISE' || reportPreset === 'CATEGORY_WISE' ? (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">{reportPreset === 'EMPLOYEE_WISE' ? 'Employee' : 'Category'}</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Entries</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Claimed (₹)</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Approved (₹)</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Reimbursed Paid (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(reportRows as Array<{ name: string; role?: string; count: number; claimed: number; approved: number; paid: number }>).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3.5 py-2.5 font-semibold">
                        {r.name} {r.role ? <span className="text-slate-400 font-mono">({r.role})</span> : ''}
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">{r.count}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">₹{r.claimed.toLocaleString('en-IN')}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-emerald-600">₹{r.approved.toLocaleString('en-IN')}</td>
                      <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">₹{r.paid.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Expense #</th>
                    <th className="px-3.5 py-2.5 font-semibold">Date</th>
                    <th className="px-3.5 py-2.5 font-semibold">Staff</th>
                    <th className="px-3.5 py-2.5 font-semibold">Category / KM</th>
                    <th className="px-3.5 py-2.5 font-semibold text-right">Claimed / Approved</th>
                    <th className="px-3.5 py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {(reportRows as StaffExpenseEntry[])
                    .filter((e) => {
                      if (reportPreset === 'DAILY') return e.date === today;
                      if (reportPreset === 'MONTHLY') return e.date.slice(0, 7) === currentMonth;
                      if (reportPreset === 'APPROVED') return ['APPROVED', 'PARTIALLY_APPROVED', 'PAID', 'CLOSED'].includes(e.status);
                      if (reportPreset === 'REJECTED') return e.status === 'REJECTED';
                      if (reportPreset === 'PENDING') return e.status === 'PENDING' || e.status === 'PENDING_APPROVAL';
                      if (reportPreset === 'FUEL_VS_KM') return Boolean(e.kmDriven || e.fuelLitres || e.category.includes('FUEL'));
                      if (reportPreset === 'REIMBURSEMENT') return ['APPROVED', 'PARTIALLY_APPROVED', 'REIMBURSEMENT_PENDING', 'PAID', 'CLOSED'].includes(e.status);
                      return true;
                    })
                    .map((e) => (
                      <tr key={e.id}>
                        <td className="px-3.5 py-2.5 font-mono">{e.expenseNumber || e.id}</td>
                        <td className="px-3.5 py-2.5 font-mono tabular-nums">{e.date}</td>
                        <td className="px-3.5 py-2.5">{e.userName}</td>
                        <td className="px-3.5 py-2.5">
                          {e.categoryLabel || e.category}
                          {e.kmDriven ? ` · ${e.kmDriven} km (₹${(e.amount / Math.max(1, e.kmDriven)).toFixed(1)}/km)` : ''}
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                          ₹{e.amount} / ₹{e.approvedAmount ?? 0}
                        </td>
                        <td className="px-3.5 py-2.5">{e.status} ({e.reimbursementStatus || 'PENDING'})</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* PREVIEW & AUDIT TRAIL MODAL */}
      {previewExp && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {previewExp.expenseNumber || previewExp.id} · {previewExp.categoryLabel || previewExp.category}
                </h4>
                <p className="text-xs text-slate-500">
                  {previewExp.userName} ({previewExp.role}) · {previewExp.date}
                </p>
              </div>
              <button type="button" onClick={() => setPreviewExp(null)} className="text-xs px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>Claimed: <strong className="font-mono">₹{previewExp.amount}</strong></div>
              <div>Approved: <strong className="font-mono">₹{previewExp.approvedAmount ?? 0}</strong></div>
              <div>Paid: <strong className="font-mono">₹{previewExp.paidAmount ?? 0}</strong></div>
              <div>Pending: <strong className="font-mono">₹{previewExp.pendingAmount ?? 0}</strong></div>
              {previewExp.approverName && <div className="col-span-2">Approved By: {previewExp.approverName} ({previewExp.approverRole})</div>}
              {previewExp.reimbursementRef && <div className="col-span-2">Payout Ref: {previewExp.reimbursementMode} · {previewExp.reimbursementRef} · {previewExp.reimbursementDate}</div>}
              {previewExp.deviceInfo && <div className="col-span-2 text-[11px] text-slate-500">IP: {previewExp.ipAddress} · {previewExp.deviceInfo}</div>}
            </div>
            {previewExp.receiptPhotoUrl && (
              <div className="border border-slate-200 dark:border-slate-700 rounded-lg p-2">
                <p className="text-xs font-medium mb-1.5">Receipt Attachment</p>
                {previewExp.receiptPhotoUrl.startsWith('data:image') || previewExp.receiptPhotoUrl.match(/\.(png|jpe?g|webp)$/i) ? (
                  <img src={previewExp.receiptPhotoUrl} alt="Receipt" className="max-h-60 rounded object-contain mx-auto" />
                ) : (
                  <a href={previewExp.receiptPhotoUrl} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline">
                    Open Attached Receipt Document
                  </a>
                )}
              </div>
            )}
            <div className="space-y-2">
              <p className="text-xs font-semibold">Audit Trail</p>
              <div className="space-y-1.5 max-h-44 overflow-y-auto text-[11px]">
                {(previewExp.auditTrail || []).map((a) => (
                  <div key={a.id} className="p-2 rounded bg-slate-50 dark:bg-slate-800 flex justify-between gap-2">
                    <span>
                      <strong>{a.action}</strong> by {a.actorName} ({a.actorRole}) {a.remarks ? `· ${a.remarks}` : ''}
                    </span>
                    <span className="font-mono text-slate-400 shrink-0">{a.timestamp.slice(0, 16)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* APPROVAL CONFIRMATION MODAL */}
      {approvalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Confirm {approvalModal.action.replace('_', ' ')} — {approvalModal.exp.expenseNumber || approvalModal.exp.id}
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {approvalModal.exp.userName} · {approvalModal.exp.categoryLabel || approvalModal.exp.category} · Claimed ₹{approvalModal.exp.amount}
            </p>
            {approvalModal.action === 'PARTIAL_APPROVE' && (
              <div>
                <label className="block text-xs font-medium mb-1">Approved Amount (₹) *</label>
                <input
                  type="number"
                  value={approvalAmt}
                  onChange={(e) => setApprovalAmt(e.target.value)}
                  max={approvalModal.exp.amount}
                  min={1}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium mb-1">
                {approvalModal.action === 'REJECT' || approvalModal.action === 'REQUEST_REVISION'
                  ? 'Mandatory Reason / Note *'
                  : 'Approval Remarks (Optional)'}
              </label>
              <textarea
                rows={3}
                value={approvalRemarks}
                onChange={(e) => setApprovalRemarks(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setApprovalModal(null)} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmApproval}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
              >
                Confirm Decision
              </button>
            </div>
          </div>
        </div>
      )}

      {/* REIMBURSEMENT PAYOUT MODAL */}
      {reimburseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-600" />
              <span>Record Reimbursement — {reimburseModal.expenseNumber || reimburseModal.id}</span>
            </h4>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Paid Amount (₹)</label>
                <input type="number" value={reimburseAmt} onChange={(e) => setReimburseAmt(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="block font-medium mb-1">Payment Mode</label>
                <select value={reimburseMode} onChange={(e) => setReimburseMode(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="NEFT">NEFT / IMPS</option>
                  <option value="CHEQUE">Cheque</option>
                </select>
              </div>
              <div>
                <label className="block font-medium mb-1">Reference / UTR</label>
                <input type="text" value={reimburseRef} onChange={(e) => setReimburseRef(e.target.value)} placeholder="UTR / Voucher #" className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="block font-medium mb-1">Payment Date</label>
                <input type="date" value={reimburseDate} onChange={(e) => setReimburseDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <div className="col-span-2">
                <label className="block font-medium mb-1">Remarks</label>
                <input type="text" value={reimburseRemarks} onChange={(e) => setReimburseRemarks(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <label className="col-span-2 flex items-center gap-2">
                <input type="checkbox" checked={closeAfterPay} onChange={(e) => setCloseAfterPay(e.target.checked)} />
                <span>Mark Expense CLOSED after full settlement</span>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReimburseModal(null)} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">Cancel</button>
              <button type="button" onClick={handleConfirmReimburse} className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold">Save Payout</button>
            </div>
          </div>
        </div>
      )}

      {/* CORRECTION REQUEST MODAL */}
      {corrModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-5 space-y-4">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600" />
              <span>Request Expense Correction ({corrModal.expenseNumber || corrModal.id})</span>
            </h4>
            <p className="text-xs text-slate-500">Submitted/approved expenses are locked. Request Biller/Admin permission to revise.</p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium mb-1">Requested New Amount (₹)</label>
                <input type="number" value={corrAmount} onChange={(e) => setCorrAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
              </div>
              <div>
                <label className="block font-medium mb-1">Requested Description</label>
                <input type="text" value={corrDesc} onChange={(e) => setCorrDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-medium mb-1">Correction Reason *</label>
                <textarea rows={3} value={corrReason} onChange={(e) => setCorrReason(e.target.value)} required className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCorrModal(null)} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs">Cancel</button>
              <button type="button" onClick={handleSubmitCorrection} className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold">Submit Correction Request</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
