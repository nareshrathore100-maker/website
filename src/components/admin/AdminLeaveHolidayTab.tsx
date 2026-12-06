import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Edit3,
  Plus,
  ShieldAlert,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CompanyHoliday, LeaveRequest } from '../../types';

const DAY_NAMES = ['रविवार (Sunday)', 'सोमवार (Monday)', 'मंगलवार (Tuesday)', 'बुधवार (Wednesday)', 'गुरुवार (Thursday)', 'शुक्रवार (Friday)', 'शनिवार (Saturday)'];

export const AdminLeaveHolidayTab: React.FC = () => {
  const {
    users,
    leaveRequests,
    attendance,
    companyHolidays,
    attendancePolicy,
    submitLeaveRequest,
    resolveLeaveRequest,
    saveCompanyHoliday,
    deleteCompanyHoliday,
    updateAttendancePolicy,
  } = useApp();

  const staffList = useMemo(() => users.filter((u) => u.role !== 'RETAILER'), [users]);
  const [subView, setSubView] = useState<'QUEUE' | 'HOLIDAYS' | 'QUOTAS'>('QUEUE');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING');

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Add Leave Form
  const [showNewLeave, setShowNewLeave] = useState(false);
  const [newLeave, setNewLeave] = useState({
    userId: staffList[0]?.id || '',
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    leaveType: 'PAID' as LeaveRequest['leaveType'],
    reason: '',
    autoApprove: false,
  });

  // Modify & Convert Leave Modal
  const [modifyTarget, setModifyTarget] = useState<LeaveRequest | null>(null);
  const [modifyForm, setModifyForm] = useState({
    fromDate: '',
    toDate: '',
    convertedLeaveType: 'PAID_LEAVE' as 'PAID_LEAVE' | 'UNPAID_LEAVE' | 'HALF_DAY',
    reviewNote: '',
  });

  // Quick Reject Modal (instead of window.prompt)
  const [rejectTarget, setRejectTarget] = useState<LeaveRequest | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // Holiday Form
  const [holidayForm, setHolidayForm] = useState<Omit<CompanyHoliday, 'id'>>({
    date: new Date().toISOString().slice(0, 10),
    name: '',
    type: 'FESTIVAL',
    paid: true,
    optionalForFieldStaff: false,
    note: '',
  });

  // Policy Quota Form
  const [quotaForm, setQuotaForm] = useState({
    defaultWeeklyOffDay: attendancePolicy?.defaultWeeklyOffDay ?? 0,
    defaultPaidLeavesPerMonth: attendancePolicy?.defaultPaidLeavesPerMonth ?? 1,
    defaultPaidLeavesPerYear: attendancePolicy?.defaultPaidLeavesPerYear ?? 12,
    carryForwardEnabled: attendancePolicy?.carryForwardEnabled ?? true,
  });

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const filteredLeaves = useMemo(() => {
    return leaveRequests
      .filter((l) => (statusFilter === 'ALL' ? true : l.status === statusFilter))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [leaveRequests, statusFilter]);

  const sortedHolidays = useMemo(
    () => [...companyHolidays].sort((a, b) => a.date.localeCompare(b.date)),
    [companyHolidays]
  );

  // Leave Balance Ledger per staff member (current year)
  const currentYear = new Date().getFullYear().toString();
  const leaveLedger = useMemo(() => {
    return staffList.map((u) => {
      const yearlyEntitlement =
        u.allowedPaidLeavesPerYear ?? attendancePolicy?.defaultPaidLeavesPerYear ?? 12;
      const carryForward = u.carryForwardLeaves ?? 0;
      const totalAllowed = yearlyEntitlement + carryForward;
      const usedPaid = attendance.filter(
        (a) =>
          a.userId === u.id &&
          a.date.startsWith(currentYear) &&
          (a.status === 'PAID_LEAVE' || a.status === 'EMERGENCY_LEAVE')
      ).length;
      const usedUnpaid = attendance.filter(
        (a) => a.userId === u.id && a.date.startsWith(currentYear) && a.status === 'UNPAID_LEAVE'
      ).length;
      const pendingCount = leaveRequests.filter((l) => l.userId === u.id && l.status === 'PENDING').length;
      return {
        user: u,
        weeklyOff: u.weeklyOffDay ?? attendancePolicy?.defaultWeeklyOffDay ?? 0,
        totalAllowed,
        usedPaid,
        usedUnpaid,
        remainingPaid: Math.max(0, totalAllowed - usedPaid),
        pendingCount,
      };
    });
  }, [staffList, attendance, leaveRequests, attendancePolicy, currentYear]);

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeave.userId || !newLeave.reason.trim()) {
      setErrorMsg('कर्मचारी और छुट्टी का कारण अनिवार्य है।');
      return;
    }
    setBusy(true);
    try {
      const res = await submitLeaveRequest(newLeave);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to submit leave');
        return;
      }
      setShowNewLeave(false);
      setNewLeave((p) => ({ ...p, reason: '' }));
      notify('छुट्टी का आवेदन दर्ज हो गया।');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveLeave = async (leave: LeaveRequest) => {
    setBusy(true);
    try {
      const res = await resolveLeaveRequest(leave.id, 'APPROVE', 'Approved by Admin');
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to approve');
        return;
      }
      notify(`${leave.userName} की छुट्टी स्वीकृत हुई और अटेंडेंस में सिंक हो गई।`);
    } finally {
      setBusy(false);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setErrorMsg('अस्वीकार करने का कारण लिखना अनिवार्य है।');
      return;
    }
    setBusy(true);
    try {
      const res = await resolveLeaveRequest(rejectTarget.id, 'REJECT', rejectReason.trim());
      if (!res.success) {
        setErrorMsg(res.error || 'Reject failed');
        return;
      }
      setRejectTarget(null);
      setRejectReason('');
      notify('छुट्टी आवेदन अस्वीकार कर दिया गया।');
    } finally {
      setBusy(false);
    }
  };

  const openModifyModal = (leave: LeaveRequest) => {
    setModifyTarget(leave);
    setModifyForm({
      fromDate: leave.adminAdjustedDates?.fromDate || leave.fromDate,
      toDate: leave.adminAdjustedDates?.toDate || leave.toDate,
      convertedLeaveType:
        leave.convertedLeaveType ||
        (leave.leaveType === 'UNPAID' ? 'UNPAID_LEAVE' : 'PAID_LEAVE'),
      reviewNote: '',
    });
    setErrorMsg(null);
  };

  const handleModifyConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modifyTarget) return;
    if (!modifyForm.reviewNote.trim()) {
      setErrorMsg('तिथि या प्रकार बदलने का कारण (Review Note) अनिवार्य है।');
      return;
    }
    setBusy(true);
    try {
      const res = await resolveLeaveRequest(
        modifyTarget.id,
        'MODIFY_CONVERT',
        modifyForm.reviewNote.trim(),
        {
          fromDate: modifyForm.fromDate,
          toDate: modifyForm.toDate,
          convertedLeaveType: modifyForm.convertedLeaveType,
        }
      );
      if (!res.success) {
        setErrorMsg(res.error || 'Modify & Convert failed');
        return;
      }
      setModifyTarget(null);
      notify(`${modifyTarget.userName} की छुट्टी संशोधित व स्वीकृत हुई।`);
    } finally {
      setBusy(false);
    }
  };

  const handleAddHoliday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!holidayForm.date || !holidayForm.name.trim()) {
      setErrorMsg('अवकाश की तिथि और नाम अनिवार्य है।');
      return;
    }
    setBusy(true);
    try {
      const res = await saveCompanyHoliday(holidayForm);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to save holiday');
        return;
      }
      setHolidayForm((p) => ({ ...p, name: '', note: '' }));
      notify('कंपनी अवकाश कैलेंडर में जोड़ा गया।');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteHoliday = async (id: string) => {
    setBusy(true);
    try {
      const res = await deleteCompanyHoliday(id);
      if (!res.success) {
        setErrorMsg(res.error || 'Delete failed');
        return;
      }
      notify('अवकाश हटा दिया गया।');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveQuotas = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await updateAttendancePolicy(quotaForm);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to save leave quotas');
        return;
      }
      notify('साप्ताहिक अवकाश व पेड लीव नियम अपडेट हो गए।');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--erp-text)] flex items-center gap-2">
            <CalendarCheck className="w-5 h-5 text-[var(--erp-primary)]" />
            छुट्टी अनुरोध, कंपनी अवकाश व लीव कोटा (Leave & Holiday Desk)
          </h2>
          <p className="text-xs text-[var(--erp-muted)]">
            Approve / Reject / Modify & Convert (Paid ↔ Unpaid ↔ Half-Day) · ऑटो-अटेंडेंस सिंक · सालाना कोटा
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['QUEUE', 'HOLIDAYS', 'QUOTAS'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setSubView(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                subView === tab
                  ? 'bg-[var(--erp-primary)] text-white'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-80'
              }`}
            >
              {tab === 'QUEUE' && `छुट्टी अनुरोध (${leaveRequests.filter((l) => l.status === 'PENDING').length})`}
              {tab === 'HOLIDAYS' && `कंपनी अवकाश (${companyHolidays.length})`}
              {tab === 'QUOTAS' && 'साप्ताहिक ऑफ व लीव बैलेंस'}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" />
            {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)} className="underline">बंद करें</button>
        </div>
      )}

      {/* SUBVIEW 1: LEAVE QUEUE */}
      {subView === 'QUEUE' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold border ${
                    statusFilter === st
                      ? 'bg-[var(--erp-primary)] text-white border-transparent'
                      : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              onClick={() => setShowNewLeave((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> नई छुट्टी दर्ज करें
            </button>
          </div>

          {showNewLeave && (
            <form
              onSubmit={handleCreateLeave}
              className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
            >
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">कर्मचारी *</label>
                <select
                  value={newLeave.userId}
                  onChange={(e) => setNewLeave((f) => ({ ...f, userId: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                >
                  {staffList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">छुट्टी प्रकार</label>
                <select
                  value={newLeave.leaveType}
                  onChange={(e) => setNewLeave((f) => ({ ...f, leaveType: e.target.value as LeaveRequest['leaveType'] }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                >
                  <option value="PAID">Paid Leave</option>
                  <option value="CASUAL">Casual Leave</option>
                  <option value="SICK">Sick Leave</option>
                  <option value="EMERGENCY">Emergency Leave</option>
                  <option value="UNPAID">Unpaid Leave</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">कब से</label>
                  <input
                    type="date"
                    value={newLeave.fromDate}
                    onChange={(e) => setNewLeave((f) => ({ ...f, fromDate: e.target.value }))}
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">कब तक</label>
                  <input
                    type="date"
                    value={newLeave.toDate}
                    onChange={(e) => setNewLeave((f) => ({ ...f, toDate: e.target.value }))}
                    className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--erp-text)] mb-1">कारण *</label>
                <input
                  type="text"
                  required
                  value={newLeave.reason}
                  onChange={(e) => setNewLeave((f) => ({ ...f, reason: e.target.value }))}
                  placeholder="छुट्टी का स्पष्ट कारण लिखें"
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>
              <div className="flex items-end justify-between gap-2">
                <label className="flex items-center gap-1.5 font-semibold text-[var(--erp-text)]">
                  <input
                    type="checkbox"
                    checked={newLeave.autoApprove}
                    onChange={(e) => setNewLeave((f) => ({ ...f, autoApprove: e.target.checked }))}
                  />
                  सीधे स्वीकृत करें
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
                >
                  सेव करें
                </button>
              </div>
            </form>
          )}

          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                    <th className="p-3">कर्मचारी</th>
                    <th className="p-3">तिथि सीमा</th>
                    <th className="p-3">प्रकार</th>
                    <th className="p-3">कारण व नोट</th>
                    <th className="p-3">स्टेटस</th>
                    <th className="p-3 text-right">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {filteredLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-[var(--erp-muted)]">
                        इस श्रेणी में कोई छुट्टी आवेदन नहीं मिला।
                      </td>
                    </tr>
                  ) : (
                    filteredLeaves.map((leave) => (
                      <tr key={leave.id} className="hover:bg-[var(--erp-surface-2)]/50">
                        <td className="p-3">
                          <div className="font-semibold text-[var(--erp-text)]">{leave.userName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">{leave.userRole || leave.role}</div>
                        </td>
                        <td className="p-3 tabular-nums text-[var(--erp-text)]">
                          <div>{leave.fromDate} → {leave.toDate}</div>
                          {leave.adminAdjustedDates && (
                            <div className="text-[11px] text-amber-600 dark:text-amber-400">
                              Adjusted: {leave.adminAdjustedDates.fromDate} → {leave.adminAdjustedDates.toDate}
                            </div>
                          )}
                        </td>
                        <td className="p-3">
                          <span className="font-semibold text-[var(--erp-text)]">{leave.leaveType}</span>
                          {leave.convertedLeaveType && (
                            <div className="text-[11px] text-[var(--erp-primary)] font-semibold">
                              Converted → {leave.convertedLeaveType}
                            </div>
                          )}
                        </td>
                        <td className="p-3 max-w-[260px]">
                          <div className="text-[var(--erp-text)]">{leave.reason}</div>
                          {leave.reviewNote && (
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              Admin Note: {leave.reviewNote} ({leave.reviewedByName})
                            </div>
                          )}
                        </td>
                        <td className="p-3 font-bold">
                          <span
                            className={
                              leave.status === 'APPROVED'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : leave.status === 'REJECTED'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }
                          >
                            {leave.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          {leave.status === 'PENDING' ? (
                            <div className="inline-flex flex-wrap justify-end gap-1.5">
                              <button
                                onClick={() => handleApproveLeave(leave)}
                                disabled={busy}
                                className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => openModifyModal(leave)}
                                disabled={busy}
                                className="px-2.5 py-1 rounded bg-blue-600 text-white font-semibold hover:bg-blue-700 inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" /> Modify & Convert
                              </button>
                              <button
                                onClick={() => {
                                  setRejectTarget(leave);
                                  setRejectReason('');
                                }}
                                disabled={busy}
                                className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold hover:bg-rose-700"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span className="text-[11px] text-[var(--erp-muted)]">{leave.reviewedAt?.slice(0, 10) || '-'}</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: COMPANY HOLIDAYS CALENDAR */}
      {subView === 'HOLIDAYS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form
            onSubmit={handleAddHoliday}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 space-y-3 text-xs"
          >
            <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-2">
              <CalendarPlus className="w-4 h-4 text-[var(--erp-primary)]" />
              नया कंपनी अवकाश जोड़ें
            </h3>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">अवकाश तिथि *</label>
              <input
                type="date"
                required
                value={holidayForm.date}
                onChange={(e) => setHolidayForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">अवकाश का नाम *</label>
              <input
                type="text"
                required
                value={holidayForm.name}
                onChange={(e) => setHolidayForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="जैसे: होली, दिवाली, गणतंत्र दिवस"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">श्रेणी</label>
              <select
                value={holidayForm.type}
                onChange={(e) => setHolidayForm((f) => ({ ...f, type: e.target.value as CompanyHoliday['type'] }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                <option value="FESTIVAL">Festival (त्योहार)</option>
                <option value="NATIONAL">National Holiday</option>
                <option value="COMPANY_SPECIAL">Company Special Off</option>
                <option value="WEEKLY_OFF">Weekly Off Override</option>
              </select>
            </div>
            <div className="flex flex-col gap-2 pt-1">
              <label className="flex items-center gap-2 font-semibold text-[var(--erp-text)]">
                <input
                  type="checkbox"
                  checked={holidayForm.paid}
                  onChange={(e) => setHolidayForm((f) => ({ ...f, paid: e.target.checked }))}
                />
                Paid Holiday (पेरोल में वेतन नहीं कटेगा)
              </label>
              <label className="flex items-center gap-2 text-[var(--erp-text)]">
                <input
                  type="checkbox"
                  checked={Boolean(holidayForm.optionalForFieldStaff)}
                  onChange={(e) => setHolidayForm((f) => ({ ...f, optionalForFieldStaff: e.target.checked }))}
                />
                फील्ड स्टाफ के लिए वैकल्पिक
              </label>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">नोट</label>
              <input
                type="text"
                value={holidayForm.note || ''}
                onChange={(e) => setHolidayForm((f) => ({ ...f, note: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
            >
              अवकाश सेव करें
            </button>
          </form>

          <div className="lg:col-span-2 bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                  <th className="p-3">तिथि</th>
                  <th className="p-3">अवकाश</th>
                  <th className="p-3">प्रकार</th>
                  <th className="p-3">वेतन नीति</th>
                  <th className="p-3 text-right">हटाएं</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--erp-border)]">
                {sortedHolidays.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-6 text-center text-[var(--erp-muted)]">
                      अभी कोई कंपनी अवकाश घोषित नहीं है।
                    </td>
                  </tr>
                ) : (
                  sortedHolidays.map((h) => (
                    <tr key={h.id}>
                      <td className="p-3 tabular-nums font-semibold text-[var(--erp-text)]">{h.date}</td>
                      <td className="p-3">
                        <div className="font-semibold text-[var(--erp-text)]">{h.name}</div>
                        {h.note && <div className="text-[11px] text-[var(--erp-muted)]">{h.note}</div>}
                      </td>
                      <td className="p-3 text-[var(--erp-muted)]">{h.type}</td>
                      <td className="p-3 font-semibold">
                        <span className={h.paid ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'}>
                          {h.paid ? 'Paid Holiday' : 'Unpaid'}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <button
                          onClick={() => handleDeleteHoliday(h.id)}
                          disabled={busy}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: QUOTAS & STAFF LEAVE LEDGER */}
      {subView === 'QUOTAS' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveQuotas}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs"
          >
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">डिफ़ॉल्ट साप्ताहिक ऑफ</label>
              <select
                value={quotaForm.defaultWeeklyOffDay}
                onChange={(e) => setQuotaForm((f) => ({ ...f, defaultWeeklyOffDay: Number(e.target.value) }))}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                {DAY_NAMES.map((dn, idx) => (
                  <option key={dn} value={idx}>
                    {dn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">मासिक पेड लीव कोटा</label>
              <input
                type="number"
                min={0}
                value={quotaForm.defaultPaidLeavesPerMonth}
                onChange={(e) => setQuotaForm((f) => ({ ...f, defaultPaidLeavesPerMonth: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">वार्षिक पेड लीव कोटा</label>
              <input
                type="number"
                min={0}
                value={quotaForm.defaultPaidLeavesPerYear}
                onChange={(e) => setQuotaForm((f) => ({ ...f, defaultPaidLeavesPerYear: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div className="flex items-center gap-2 pb-1.5">
              <input
                id="carryForwardChk"
                type="checkbox"
                checked={quotaForm.carryForwardEnabled}
                onChange={(e) => setQuotaForm((f) => ({ ...f, carryForwardEnabled: e.target.checked }))}
              />
              <label htmlFor="carryForwardChk" className="font-semibold text-[var(--erp-text)]">
                Carry Forward लागू करें
              </label>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
            >
              नियम अपडेट करें
            </button>
          </form>

          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <div className="p-3 border-b border-[var(--erp-border)] flex items-center gap-2 text-xs font-bold text-[var(--erp-text)]">
              <Users className="w-4 h-4 text-[var(--erp-primary)]" />
              कर्मचारी वार्षिक लीव बैलेंस लेज़र ({currentYear})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                    <th className="p-3">कर्मचारी</th>
                    <th className="p-3">Weekly Off</th>
                    <th className="p-3 text-right">कुल कोटा (सालाना+CF)</th>
                    <th className="p-3 text-right">उपयोग Paid Leave</th>
                    <th className="p-3 text-right">Unpaid Leave</th>
                    <th className="p-3 text-right">शेष Paid Balance</th>
                    <th className="p-3 text-right">Pending Req</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {leaveLedger.map((row) => (
                    <tr key={row.user.id}>
                      <td className="p-3">
                        <div className="font-semibold text-[var(--erp-text)]">{row.user.name}</div>
                        <div className="text-[11px] text-[var(--erp-muted)]">{row.user.role}</div>
                      </td>
                      <td className="p-3 text-[var(--erp-muted)]">{DAY_NAMES[row.weeklyOff]?.split(' ')[0]}</td>
                      <td className="p-3 text-right tabular-nums font-semibold text-[var(--erp-text)]">{row.totalAllowed}</td>
                      <td className="p-3 text-right tabular-nums text-blue-600 dark:text-blue-400">{row.usedPaid}</td>
                      <td className="p-3 text-right tabular-nums text-rose-600 dark:text-rose-400">{row.usedUnpaid}</td>
                      <td className="p-3 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {row.remainingPaid}
                      </td>
                      <td className="p-3 text-right tabular-nums">{row.pendingCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODIFY & CONVERT MODAL */}
      {modifyTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleModifyConvertSubmit}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-start justify-between border-b border-[var(--erp-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--erp-text)]">Modify & Convert Leave</h3>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  {modifyTarget.userName} · अनुरोध: {modifyTarget.fromDate} से {modifyTarget.toDate}
                </p>
              </div>
              <button type="button" onClick={() => setModifyTarget(null)} className="text-[var(--erp-muted)]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">संशोधित From Date</label>
                <input
                  type="date"
                  required
                  value={modifyForm.fromDate}
                  onChange={(e) => setModifyForm((f) => ({ ...f, fromDate: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">संशोधित To Date</label>
                <input
                  type="date"
                  required
                  value={modifyForm.toDate}
                  onChange={(e) => setModifyForm((f) => ({ ...f, toDate: e.target.value }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">अटेंडेंस में परिवर्तित प्रकार</label>
              <select
                value={modifyForm.convertedLeaveType}
                onChange={(e) =>
                  setModifyForm((f) => ({
                    ...f,
                    convertedLeaveType: e.target.value as 'PAID_LEAVE' | 'UNPAID_LEAVE' | 'HALF_DAY',
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                <option value="PAID_LEAVE">PAID_LEAVE (पेड लीव)</option>
                <option value="UNPAID_LEAVE">UNPAID_LEAVE (वेतन कटौती के साथ)</option>
                <option value="HALF_DAY">HALF_DAY (आधा दिन)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">कारण / Review Note *</label>
              <input
                type="text"
                required
                value={modifyForm.reviewNote}
                onChange={(e) => setModifyForm((f) => ({ ...f, reviewNote: e.target.value }))}
                placeholder="जैसे: कोटा समाप्त होने पर Unpaid में बदला गया"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button
                type="button"
                onClick={() => setModifyTarget(null)}
                className="px-4 py-1.5 rounded-lg border border-[var(--erp-border)] font-semibold"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
              >
                बदलें और स्वीकृत करें
              </button>
            </div>
          </form>
        </div>
      )}

      {/* REJECT MODAL */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-start justify-between">
              <h3 className="text-base font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <XCircle className="w-4 h-4" /> छुट्टी अस्वीकार करें
              </h3>
              <button type="button" onClick={() => setRejectTarget(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[var(--erp-muted)]">
              {rejectTarget.userName} ({rejectTarget.fromDate} → {rejectTarget.toDate})
            </p>
            <input
              type="text"
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="अस्वीकार करने का अनिवार्य कारण लिखें..."
              className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectTarget(null)} className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)]">
                बंद करें
              </button>
              <button type="submit" disabled={busy} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold">
                Reject Leave
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
