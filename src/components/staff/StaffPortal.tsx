import React, { useState, useEffect, useCallback } from 'react';
import {
  Clock,
  Calendar,
  CalendarDays,
  Wallet,
  Briefcase,
  Bell,
  UserCheck,
  CheckCircle2,
  FileDown,
  Send,
  LogIn,
  LogOut,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useApp } from '../../context/AppContext';
import type {
  AttendanceEntry,
  CompanyHoliday,
  LeaveRequest,
  PayrollRecord,
  SalaryAdvance,
  StaffWorkAssignment,
} from '../../types';
import { SafeImage } from '../common/SafeImage';
import { EmptyState } from '../common/EmptyState';
import { TableSkeleton } from '../common/TableSkeleton';

type StaffTab =
  | 'overview'
  | 'attendance'
  | 'leaves'
  | 'holidays'
  | 'salary'
  | 'advance'
  | 'tasks'
  | 'notifications'
  | 'profile';

interface StaffSummaryPayload {
  today: string;
  todayAttendance: AttendanceEntry | null;
  attendance: AttendanceEntry[];
  allAttendance: AttendanceEntry[];
  leaveRequests: LeaveRequest[];
  leaveBalance: {
    allowedMonthly: number;
    allowedYearly: number;
    usedYearly: number;
    remainingYearly: number;
  };
  companyHolidays: CompanyHoliday[];
  payrollRecords: PayrollRecord[];
  salaryAdvances: SalaryAdvance[];
  workAssignments: StaffWorkAssignment[];
}

export const StaffPortal: React.FC = () => {
  const {
    currentUser,
    language,
    notifications,
    fetchMyHrSummary,
    myCheckIn,
    myCheckOut,
    submitLeaveRequest,
    requestSalaryAdvanceSelf,
    updateWorkAssignmentStatus,
    markNotificationRead,
  } = useApp();
  const isHindi = language === 'hi';

  const [tab, setTab] = useState<StaffTab>('overview');
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [summary, setSummary] = useState<StaffSummaryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Leave form
  const [leaveFrom, setLeaveFrom] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveTo, setLeaveTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [leaveType, setLeaveType] = useState<LeaveRequest['leaveType']>('CASUAL');
  const [leaveReason, setLeaveReason] = useState('');

  // Advance form
  const [advAmount, setAdvAmount] = useState('');
  const [advReason, setAdvReason] = useState('');

  const loadSummary = useCallback(async () => {
    setLoading(true);
    const data = await fetchMyHrSummary(month);
    if (data) {
      setSummary(data as unknown as StaffSummaryPayload);
    }
    setLoading(false);
  }, [fetchMyHrSummary, month]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handleCheckIn = async () => {
    const res = await myCheckIn();
    if (res.success) {
      setFeedback(isHindi ? 'आज की उपस्थिति (Check-in) सफलतापूर्वक दर्ज हुई।' : 'Checked in successfully.');
      await loadSummary();
    } else {
      setFeedback(res.error || 'Check-in failed');
    }
  };

  const handleCheckOut = async () => {
    const res = await myCheckOut();
    if (res.success) {
      setFeedback(isHindi ? 'Check-out समय सफलतापूर्वक दर्ज हुआ।' : 'Checked out successfully.');
      await loadSummary();
    } else {
      setFeedback(res.error || 'Check-out failed');
    }
  };

  const handleApplyLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveReason.trim()) return;
    const res = await submitLeaveRequest({
      fromDate: leaveFrom,
      toDate: leaveTo,
      leaveType,
      reason: leaveReason.trim(),
    });
    if (res.success) {
      setLeaveReason('');
      setFeedback(isHindi ? 'छुट्टी का आवेदन सबमिट हो गया।' : 'Leave application submitted.');
      await loadSummary();
    } else {
      setFeedback(res.error || 'Failed to apply leave');
    }
  };

  const handleAdvanceRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(advAmount);
    if (!amt || !advReason.trim()) return;
    const res = await requestSalaryAdvanceSelf(amt, advReason.trim());
    if (res.success) {
      setAdvAmount('');
      setAdvReason('');
      setFeedback(isHindi ? 'अग्रिम (Advance) अनुरोध एडमिन को भेजा गया।' : 'Salary advance request sent to Admin.');
      await loadSummary();
    } else {
      setFeedback(res.error || 'Request failed');
    }
  };

  const downloadSalarySlip = (rec: PayrollRecord) => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('MONIKA INDUSTRIES — SALARY SLIP', 14, 18);
    doc.setFontSize(10);
    doc.text('RIICO Industrial Area, Sojat City, Pali, Rajasthan', 14, 25);
    doc.line(14, 29, 196, 29);

    doc.setFontSize(11);
    doc.text(`Employee: ${rec.userName} (${rec.employeeId || rec.userId})`, 14, 38);
    doc.text(`Role: ${rec.role}    |    Month: ${rec.month}`, 14, 45);
    doc.text(`Status: ${rec.status}${rec.paidAt ? ` (Paid ${rec.paidAt.slice(0, 10)})` : ''}`, 14, 52);

    let y = 65;
    const rows: [string, string][] = [
      ['Base Salary / Rate', `Rs. ${rec.baseSalary.toLocaleString('en-IN')}`],
      ['Present Days / Half Days', `${rec.presentDays} Full, ${rec.halfDays} Half`],
      ['Paid Holidays / Weekly Offs', `${rec.paidHolidayDays} Holidays, ${rec.weeklyOffDays} Off`],
      ['Paid Leave / Unpaid Leave / Absent', `${rec.paidLeaveDays} Paid, ${rec.unpaidLeaveDays} Unpaid, ${rec.absentDays} Absent`],
      ['Overtime Amount', `+ Rs. ${rec.overtimeAmount.toLocaleString('en-IN')}`],
      ['Incentive / Bonus', `+ Rs. ${(rec.incentiveAmount + rec.bonusAmount).toLocaleString('en-IN')}`],
      ['Late Deduction', `- Rs. ${rec.lateDeductionAmount.toLocaleString('en-IN')}`],
      ['Unpaid Leave Deduction', `- Rs. ${rec.unpaidLeaveDeduction.toLocaleString('en-IN')}`],
      ['Salary Advance Recovery', `- Rs. ${rec.advanceRecoveryAmount.toLocaleString('en-IN')}`],
      ['Gross Payable', `Rs. ${rec.grossPayable.toLocaleString('en-IN')}`],
      ['NET PAYABLE', `Rs. ${rec.netPayable.toLocaleString('en-IN')}`],
    ];
    rows.forEach(([k, v]) => {
      doc.text(k, 14, y);
      doc.text(v, 140, y);
      y += 8;
    });

    doc.save(`Salary_Slip_${rec.userName.replace(/\s+/g, '_')}_${rec.month}.pdf`);
  };

  const navItems: { id: StaffTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: isHindi ? 'होम / सारांश' : 'Overview', icon: UserCheck },
    { id: 'attendance', label: isHindi ? 'मेरी उपस्थिति' : 'My Attendance', icon: Clock },
    { id: 'leaves', label: isHindi ? 'छुट्टी (Leave)' : 'Leave & Balance', icon: Calendar },
    { id: 'holidays', label: isHindi ? 'कंपनी अवकाश' : 'Holidays', icon: CalendarDays },
    { id: 'salary', label: isHindi ? 'मेरी सैलरी' : 'My Salary & Slips', icon: Wallet },
    { id: 'advance', label: isHindi ? 'अग्रिम अनुरोध' : 'Advance Request', icon: Send },
    { id: 'tasks', label: isHindi ? 'मेरा कार्य' : 'Work Assigned', icon: Briefcase },
    { id: 'notifications', label: isHindi ? 'सूचनाएं' : 'Notifications', icon: Bell },
    { id: 'profile', label: isHindi ? 'मेरी प्रोफ़ाइल' : 'My Profile', icon: CheckCircle2 },
  ];

  const myNotifs = notifications.filter(
    (n) => !n.targetUserId || n.targetUserId === currentUser.id
  );

  if (loading && !summary) {
    return <TableSkeleton cards={4} />;
  }

  return (
    <div className="space-y-6">
      {/* Top Staff Header Band */}
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SafeImage
            src={currentUser.avatar}
            alt={currentUser.name}
            fallbackText={currentUser.name}
            className="w-12 h-12 rounded-xl object-cover border border-[var(--erp-border)] shrink-0"
          />
          <div>
            <h1 className="text-lg font-black text-[var(--erp-text)] tracking-tight">
              {currentUser.name}
            </h1>
            <p className="text-xs text-[var(--erp-muted)] font-medium mt-0.5">
              {currentUser.designation || currentUser.role} · ID {currentUser.employeeId || currentUser.id} · Branch {currentUser.assignedBranchId || 'HQ Sojat'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!summary?.todayAttendance?.checkInTime ? (
            <button
              type="button"
              onClick={handleCheckIn}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              {isHindi ? 'Check-In (हाजिरी लगाएं)' : 'Check In Now'}
            </button>
          ) : !summary?.todayAttendance?.checkOutTime ? (
            <button
              type="button"
              onClick={handleCheckOut}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              {isHindi ? `Check-Out (In: ${summary.todayAttendance.checkInTime})` : `Check Out (In ${summary.todayAttendance.checkInTime})`}
            </button>
          ) : (
            <span className="px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-xs font-bold text-emerald-600 tabular-nums">
              Shift Complete: {summary.todayAttendance.checkInTime} – {summary.todayAttendance.checkOutTime}
            </span>
          )}
        </div>
      </div>

      {feedback && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl px-4 py-2.5 text-xs font-bold text-[var(--erp-primary)] flex items-center justify-between">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 shrink-0 transition cursor-pointer whitespace-nowrap border ${
                active
                  ? 'bg-[var(--erp-primary)] text-white border-transparent'
                  : 'bg-[var(--erp-surface)] text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Overview Tab */}
      {tab === 'overview' && summary && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--erp-muted)]">Today Status</p>
              <p className="text-xl font-black text-[var(--erp-text)] mt-1 tabular-nums">
                {summary.todayAttendance?.status || 'NOT CHECKED IN'}
              </p>
              <p className="text-[11px] text-[var(--erp-muted)] mt-1">
                In: {summary.todayAttendance?.checkInTime || '--:--'} · Out: {summary.todayAttendance?.checkOutTime || '--:--'}
              </p>
            </div>
            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--erp-muted)]">Month Present</p>
              <p className="text-xl font-black text-[var(--erp-text)] mt-1 tabular-nums">
                {summary.attendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length} Days
              </p>
              <p className="text-[11px] text-[var(--erp-muted)] mt-1">Month {month}</p>
            </div>
            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--erp-muted)]">Paid Leave Balance</p>
              <p className="text-xl font-black text-[var(--erp-text)] mt-1 tabular-nums">
                {summary.leaveBalance.remainingYearly} / {summary.leaveBalance.allowedYearly}
              </p>
              <p className="text-[11px] text-[var(--erp-muted)] mt-1">Used: {summary.leaveBalance.usedYearly} days</p>
            </div>
            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--erp-muted)]">Assigned Work</p>
              <p className="text-xl font-black text-[var(--erp-text)] mt-1 tabular-nums">
                {summary.workAssignments.filter((w) => w.status !== 'COMPLETED').length} Open
              </p>
              <p className="text-[11px] text-[var(--erp-muted)] mt-1">
                Active Advance: ₹{summary.salaryAdvances.filter((a) => a.status === 'ACTIVE').reduce((s, a) => s + a.balanceAmount, 0).toLocaleString('en-IN')}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-black text-[var(--erp-text)]">Upcoming Paid Holidays</h3>
              {summary.companyHolidays.length === 0 ? (
                <p className="text-xs text-[var(--erp-muted)]">No holidays declared.</p>
              ) : (
                <div className="divide-y divide-[var(--erp-border)]">
                  {summary.companyHolidays.slice(0, 5).map((h) => (
                    <div key={h.id} className="py-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-[var(--erp-text)]">{h.name}</span>
                      <span className="font-mono text-[var(--erp-muted)] tabular-nums">{h.date}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
              <h3 className="text-sm font-black text-[var(--erp-text)]">Pending Tasks & Requests</h3>
              {summary.workAssignments.length === 0 ? (
                <p className="text-xs text-[var(--erp-muted)]">No tasks assigned right now.</p>
              ) : (
                <div className="space-y-2">
                  {summary.workAssignments.slice(0, 4).map((w) => (
                    <div key={w.id} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-[var(--erp-text)]">{w.title}</p>
                        <p className="text-[11px] text-[var(--erp-muted)]">{w.priority} · Due {w.dueDate || 'Today'}</p>
                      </div>
                      <span className="text-[11px] font-mono font-bold text-[var(--erp-primary)]">{w.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Attendance Tab */}
      {tab === 'attendance' && summary && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-black text-[var(--erp-text)]">Monthly Attendance Register</h3>
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs font-bold"
            />
          </div>
          {summary.attendance.length === 0 ? (
            <EmptyState title="No Attendance Logged" description={`No attendance records found for ${month}. Use Check In above to log today.`} />
          ) : (
            <>
              <div className="md:hidden space-y-2">
                {summary.attendance.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold tabular-nums">{a.date}</span>
                      <span className="font-bold">{a.status}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[var(--erp-muted)] tabular-nums">
                      <span>In: {a.checkInTime || '-'} · Out: {a.checkOutTime || '-'}</span>
                      <span>Late: {a.lateMinutes ? `${a.lateMinutes}m` : '0m'}</span>
                    </div>
                    {a.note && <p className="text-[11px] text-[var(--erp-muted)]">{a.note}</p>}
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] text-left text-[var(--erp-muted)]">
                    <th className="py-2 pr-3">Date</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Check-In</th>
                    <th className="py-2 pr-3">Check-Out</th>
                    <th className="py-2 pr-3">Late</th>
                    <th className="py-2">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {summary.attendance.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-3 font-mono font-bold tabular-nums">{a.date}</td>
                      <td className="py-2.5 pr-3 font-bold">{a.status}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{a.checkInTime || '-'}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{a.checkOutTime || '-'}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{a.lateMinutes ? `${a.lateMinutes}m` : '0m'}</td>
                      <td className="py-2.5 text-[var(--erp-muted)]">{a.note || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {/* Leaves Tab */}
      {tab === 'leaves' && summary && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={handleApplyLeave} className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-black text-[var(--erp-text)]">Apply for Leave</h3>
            <div>
              <label className="text-[11px] font-bold text-[var(--erp-muted)] block mb-1">Leave Type</label>
              <select
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value as LeaveRequest['leaveType'])}
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs font-bold"
              >
                <option value="CASUAL">Casual Leave</option>
                <option value="PAID">Paid Leave</option>
                <option value="SICK">Sick Leave</option>
                <option value="EMERGENCY">Emergency Leave</option>
                <option value="UNPAID">Unpaid Leave</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-bold text-[var(--erp-muted)] block mb-1">From</label>
                <input type="date" value={leaveFrom} onChange={(e) => setLeaveFrom(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs font-bold" required />
              </div>
              <div>
                <label className="text-[11px] font-bold text-[var(--erp-muted)] block mb-1">To</label>
                <input type="date" value={leaveTo} onChange={(e) => setLeaveTo(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs font-bold" required />
              </div>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[var(--erp-muted)] block mb-1">Reason</label>
              <textarea
                rows={3}
                value={leaveReason}
                onChange={(e) => setLeaveReason(e.target.value)}
                placeholder="Enter leave reason..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[var(--erp-primary)] text-white text-xs font-bold cursor-pointer">
              Submit Leave Request
            </button>
          </form>

          <div className="lg:col-span-2 bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[var(--erp-text)]">My Leave History</h3>
              <span className="text-xs font-bold text-[var(--erp-muted)] tabular-nums">
                Remaining Paid Balance: {summary.leaveBalance.remainingYearly} days
              </span>
            </div>
            {summary.leaveRequests.length === 0 ? (
              <EmptyState title="No Leave Requests" description="You have not submitted any leave requests yet." />
            ) : (
              <div className="divide-y divide-[var(--erp-border)]">
                {summary.leaveRequests.map((l) => (
                  <div key={l.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[var(--erp-text)]">
                        {l.leaveType} · <span className="font-mono">{l.fromDate} → {l.toDate}</span>
                      </p>
                      <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">{l.reason}</p>
                      {l.reviewNote && <p className="text-[11px] text-amber-600 mt-0.5">Note: {l.reviewNote}</p>}
                    </div>
                    <span className="text-xs font-mono font-black">{l.status}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Holidays Tab */}
      {tab === 'holidays' && summary && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-black text-[var(--erp-text)]">Company Holiday Calendar</h3>
          {summary.companyHolidays.length === 0 ? (
            <EmptyState title="No Holidays Configured" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {summary.companyHolidays.map((h) => (
                <div key={h.id} className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between">
                  <div>
                    <p className="text-xs font-black text-[var(--erp-text)]">{h.name}</p>
                    <p className="text-[11px] text-[var(--erp-muted)]">{h.type} · {h.paid ? 'Paid Holiday' : 'Unpaid'}</p>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums">{h.date}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Salary Tab */}
      {tab === 'salary' && summary && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[var(--erp-text)]">My Salary & Downloadable Slips</h3>
              <p className="text-xs text-[var(--erp-muted)]">Monthly Salary: ₹{(currentUser.salary || 0).toLocaleString('en-IN')}</p>
            </div>
          </div>
          {summary.payrollRecords.length === 0 ? (
            <EmptyState title="No Payroll Slips Generated Yet" description="Once monthly payroll is processed by Admin, your verified salary slips will appear here for PDF download." />
          ) : (
            <div className="divide-y divide-[var(--erp-border)]">
              {summary.payrollRecords.map((rec) => (
                <div key={rec.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-[var(--erp-text)] tabular-nums">
                      Month {rec.month} · Net ₹{rec.netPayable.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-[var(--erp-muted)] tabular-nums">
                      Present: {rec.presentDays} · Gross: ₹{rec.grossPayable.toLocaleString('en-IN')} · Advance Recovery: ₹{rec.advanceRecoveryAmount.toLocaleString('en-IN')} · {rec.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => downloadSalarySlip(rec)}
                    className="px-3 py-1.5 rounded-xl bg-[var(--erp-primary)] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    Salary Slip PDF
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Advance Request Tab */}
      {tab === 'advance' && summary && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleAdvanceRequest} className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-black text-[var(--erp-text)]">Request Salary Advance</h3>
            <div>
              <label className="text-[11px] font-bold text-[var(--erp-muted)] block mb-1">Amount (₹)</label>
              <input
                type="number"
                min={100}
                value={advAmount}
                onChange={(e) => setAdvAmount(e.target.value)}
                placeholder="e.g. 2500"
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs font-bold"
                required
              />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[var(--erp-muted)] block mb-1">Reason</label>
              <textarea
                rows={3}
                value={advReason}
                onChange={(e) => setAdvReason(e.target.value)}
                placeholder="Purpose of advance..."
                className="w-full px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-xs"
                required
              />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-[var(--erp-primary)] text-white text-xs font-bold cursor-pointer">
              Send Advance Request to Admin
            </button>
          </form>

          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-black text-[var(--erp-text)]">Active Salary Advances</h3>
            {summary.salaryAdvances.length === 0 ? (
              <EmptyState title="No Active Advances" />
            ) : (
              <div className="divide-y divide-[var(--erp-border)]">
                {summary.salaryAdvances.map((a) => (
                  <div key={a.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-[var(--erp-text)] tabular-nums">₹{a.amount.toLocaleString('en-IN')} ({a.status})</p>
                      <p className="text-[11px] text-[var(--erp-muted)]">{a.reason} · EMI ₹{a.monthlyRecoveryAmount}/mo</p>
                    </div>
                    <span className="font-mono font-bold tabular-nums">Bal: ₹{a.balanceAmount.toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Work Assigned Tab */}
      {tab === 'tasks' && summary && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-black text-[var(--erp-text)]">Work Assigned</h3>
          {summary.workAssignments.length === 0 ? (
            <EmptyState title="No Assigned Work" description="Tasks assigned to you by Admin appear here." />
          ) : (
            <div className="space-y-2.5">
              {summary.workAssignments.map((w) => (
                <div key={w.id} className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-black text-[var(--erp-text)]">{w.title}</p>
                    <p className="text-[11px] text-[var(--erp-muted)]">{w.description}</p>
                    <p className="text-[10px] font-mono text-[var(--erp-muted)] mt-1">Priority: {w.priority} · Due: {w.dueDate || 'Today'} · Assigned by {w.assignedBy}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {w.status !== 'COMPLETED' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateWorkAssignmentStatus(w.id, 'COMPLETED');
                          await loadSummary();
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Mark Complete
                      </button>
                    )}
                    <span className="text-xs font-mono font-bold">{w.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Notifications Tab */}
      {tab === 'notifications' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
          <h3 className="text-sm font-black text-[var(--erp-text)]">My Notifications</h3>
          {myNotifs.length === 0 ? (
            <EmptyState title="No Notifications" />
          ) : (
            <div className="divide-y divide-[var(--erp-border)]">
              {myNotifs.map((n) => (
                <div key={n.id} className="py-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[var(--erp-text)]">{n.title}</p>
                    <p className="text-[11px] text-[var(--erp-muted)]">{isHindi ? n.hindiMessage : n.message}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="text-[11px] font-bold text-[var(--erp-primary)] cursor-pointer whitespace-nowrap"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Profile Tab */}
      {tab === 'profile' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <p className="text-[11px] font-bold text-[var(--erp-muted)] uppercase">Full Name</p>
            <p className="font-bold text-[var(--erp-text)] mt-0.5">{currentUser.name}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--erp-muted)] uppercase">Employee ID</p>
            <p className="font-mono font-bold text-[var(--erp-text)] mt-0.5">{currentUser.employeeId || currentUser.id}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--erp-muted)] uppercase">Mobile / Email</p>
            <p className="font-bold text-[var(--erp-text)] mt-0.5">{currentUser.phone} · {currentUser.email || '-'}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--erp-muted)] uppercase">KYC Status (Masked)</p>
            <p className="font-mono font-bold text-[var(--erp-text)] mt-0.5">
              PAN: {currentUser.panCard || 'N/A'} · Aadhaar: {currentUser.aadharCard || 'N/A'}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--erp-muted)] uppercase">Joining Date</p>
            <p className="font-bold text-[var(--erp-text)] mt-0.5">{currentUser.joiningDate || '-'}</p>
          </div>
          <div>
            <p className="text-[11px] font-bold text-[var(--erp-muted)] uppercase">Salary & Status</p>
            <p className="font-bold text-[var(--erp-text)] mt-0.5 tabular-nums">
              ₹{(currentUser.salary || 0).toLocaleString('en-IN')} / mo · {currentUser.employmentStatus || currentUser.status}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
