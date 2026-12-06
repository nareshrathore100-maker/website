import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileText,
  Filter,
  Search,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useApp } from '../../context/AppContext';
import { AttendanceEntry, AttendanceStatus, User } from '../../types';

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; short: string; colorClass: string }[] = [
  { value: 'PRESENT', label: 'Present (हाजिर)', short: 'P', colorClass: 'text-emerald-700 dark:text-emerald-400' },
  { value: 'ABSENT', label: 'Absent (गैरहाजिर)', short: 'A', colorClass: 'text-rose-700 dark:text-rose-400' },
  { value: 'HALF_DAY', label: 'Half Day (आधा दिन)', short: 'HD', colorClass: 'text-amber-700 dark:text-amber-400' },
  { value: 'LATE', label: 'Late Arrival (देरी)', short: 'LT', colorClass: 'text-orange-700 dark:text-orange-400' },
  { value: 'EARLY_LEAVING', label: 'Early Leaving', short: 'EL', colorClass: 'text-yellow-700 dark:text-yellow-400' },
  { value: 'WEEKLY_OFF', label: 'Weekly Off', short: 'WO', colorClass: 'text-slate-600 dark:text-slate-400' },
  { value: 'PAID_LEAVE', label: 'Paid Leave', short: 'PL', colorClass: 'text-blue-700 dark:text-blue-400' },
  { value: 'UNPAID_LEAVE', label: 'Unpaid Leave', short: 'UL', colorClass: 'text-rose-600 dark:text-rose-400' },
  { value: 'EMERGENCY_LEAVE', label: 'Emergency Leave', short: 'EM', colorClass: 'text-purple-700 dark:text-purple-400' },
  { value: 'COMPANY_HOLIDAY', label: 'Company Holiday', short: 'CH', colorClass: 'text-indigo-700 dark:text-indigo-400' },
  { value: 'WFH', label: 'Work From Home / Field', short: 'WFH', colorClass: 'text-teal-700 dark:text-teal-400' },
];

const STATUS_META: Record<string, { label: string; short: string; colorClass: string }> = Object.fromEntries(
  STATUS_OPTIONS.map((s) => [s.value, { label: s.label, short: s.short, colorClass: s.colorClass }])
);
STATUS_META.LEAVE = { label: 'Leave', short: 'LV', colorClass: 'text-blue-700 dark:text-blue-400' };

export const AdminAttendanceTab: React.FC = () => {
  const {
    users,
    attendance,
    companyHolidays,
    attendancePolicy,
    companySettings,
    markAttendance,
    markAttendanceBulk,
  } = useApp();

  const staffList = useMemo(
    () => users.filter((u) => u.role !== 'RETAILER'),
    [users]
  );

  const today = new Date().toISOString().slice(0, 10);
  const [subView, setSubView] = useState<'DAILY' | 'MATRIX' | 'HISTORY'>('DAILY');
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(today.slice(0, 7));
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [historyUserId, setHistoryUserId] = useState<string>(staffList[0]?.id || '');

  // Bulk Mark Toolbar
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<AttendanceStatus>('PRESENT');
  const [bulkCheckIn, setBulkCheckIn] = useState(attendancePolicy?.shiftStartTime || '09:30');
  const [bulkNote, setBulkNote] = useState('');

  // Mark / Edit Modal
  const [modalTargetUser, setModalTargetUser] = useState<User | null>(null);
  const [modalDate, setModalDate] = useState(today);
  const [modalExisting, setModalExisting] = useState<AttendanceEntry | null>(null);
  const [modalForm, setModalForm] = useState({
    status: 'PRESENT' as AttendanceStatus,
    checkInTime: '09:30',
    checkOutTime: '18:30',
    lateMinutes: 0,
    earlyLeavingMinutes: 0,
    overtimeMinutes: 0,
    note: '',
    modificationReason: '',
    correctionStatus: 'APPROVED' as 'APPROVED' | 'PENDING' | 'REJECTED',
    exceptionApproved: false,
    exceptionNote: '',
  });

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (q) {
        const match =
          u.name.toLowerCase().includes(q) ||
          (u.employeeId || '').toLowerCase().includes(q) ||
          u.phone.includes(q);
        if (!match) return false;
      }
      if (subView === 'DAILY' && statusFilter !== 'ALL') {
        const entry = attendance.find((a) => a.userId === u.id && a.date === selectedDate);
        const eff = entry?.status || 'NOT_MARKED';
        if (statusFilter === 'NOT_MARKED') return !entry;
        if (eff !== statusFilter) return false;
      }
      return true;
    });
  }, [staffList, roleFilter, searchQuery, subView, statusFilter, attendance, selectedDate]);

  // Daily KPIs
  const dailySummary = useMemo(() => {
    const entries = attendance.filter((a) => a.date === selectedDate);
    const present = entries.filter((e) => e.status === 'PRESENT' || e.status === 'WFH').length;
    const late = entries.filter((e) => e.status === 'LATE').length;
    const halfDay = entries.filter((e) => e.status === 'HALF_DAY' || e.status === 'EARLY_LEAVING').length;
    const absent = entries.filter((e) => e.status === 'ABSENT').length;
    const onLeave = entries.filter((e) =>
      ['PAID_LEAVE', 'UNPAID_LEAVE', 'EMERGENCY_LEAVE', 'LEAVE'].includes(e.status)
    ).length;
    const markedIds = new Set(entries.map((e) => e.userId));
    const unmarked = staffList.filter((u) => (u.employmentStatus || u.status) === 'ACTIVE' && !markedIds.has(u.id)).length;
    return { present, late, halfDay, absent, onLeave, unmarked, totalMarked: entries.length };
  }, [attendance, selectedDate, staffList]);

  const holidayForSelectedDate = useMemo(
    () => companyHolidays.find((h) => h.date === selectedDate),
    [companyHolidays, selectedDate]
  );

  const openMarkModal = (user: User, dateStr: string) => {
    const existing = attendance.find((a) => a.userId === user.id && a.date === dateStr) || null;
    setModalTargetUser(user);
    setModalDate(dateStr);
    setModalExisting(existing);
    setModalForm({
      status: existing?.status || 'PRESENT',
      checkInTime: existing?.checkInTime || attendancePolicy?.shiftStartTime || '09:30',
      checkOutTime: existing?.checkOutTime || attendancePolicy?.shiftEndTime || '18:30',
      lateMinutes: existing?.lateMinutes ?? 0,
      earlyLeavingMinutes: existing?.earlyLeavingMinutes ?? 0,
      overtimeMinutes: existing?.overtimeMinutes ?? 0,
      note: existing?.note || '',
      modificationReason: '',
      correctionStatus: existing?.correctionStatus || 'APPROVED',
      exceptionApproved: Boolean(existing?.exceptionApproved),
      exceptionNote: existing?.exceptionNote || '',
    });
    setErrorMsg(null);
  };

  const handleSaveAttendanceModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalTargetUser) return;
    if (modalExisting && !modalForm.modificationReason.trim()) {
      setErrorMsg('मौजूदा हाजिरी बदलने के लिए कारण (Modification Reason) लिखना अनिवार्य है।');
      return;
    }
    setIsSaving(true);
    try {
      const res = await markAttendance({
        userId: modalTargetUser.id,
        date: modalDate,
        status: modalForm.status,
        checkInTime: modalForm.checkInTime || undefined,
        checkOutTime: modalForm.checkOutTime || undefined,
        lateMinutes: Number(modalForm.lateMinutes) || 0,
        earlyLeavingMinutes: Number(modalForm.earlyLeavingMinutes) || 0,
        overtimeMinutes: Number(modalForm.overtimeMinutes) || 0,
        note: modalForm.note || undefined,
        modificationReason: modalExisting ? modalForm.modificationReason.trim() : undefined,
        correctionStatus: modalForm.correctionStatus,
        exceptionApproved: modalForm.exceptionApproved,
        exceptionNote: modalForm.exceptionNote || undefined,
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to save attendance');
        return;
      }
      setModalTargetUser(null);
      notify(`${modalTargetUser.name} (${modalDate}) की हाजिरी सेव हो गई।`);
    } finally {
      setIsSaving(false);
    }
  };

  const handleBulkSubmit = async () => {
    if (bulkSelectedIds.length === 0) {
      setErrorMsg('बल्क मार्क करने के लिए कम से कम एक कर्मचारी चुनें।');
      return;
    }
    setIsSaving(true);
    try {
      const res = await markAttendanceBulk(
        selectedDate,
        bulkSelectedIds.map((userId) => ({
          userId,
          status: bulkStatus,
          checkInTime: bulkCheckIn || undefined,
          note: bulkNote || undefined,
        }))
      );
      if (!res.success) {
        setErrorMsg(res.error || 'Bulk mark failed');
        return;
      }
      setBulkSelectedIds([]);
      setBulkNote('');
      notify(`${bulkSelectedIds.length} कर्मचारियों की हाजिरी (${selectedDate}) अपडेट हुई।`);
    } finally {
      setIsSaving(false);
    }
  };

  // Monthly Matrix Days
  const daysInMonth = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    if (!y || !m) return 30;
    return new Date(y, m, 0).getDate();
  }, [selectedMonth]);

  const matrixDayList = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => String(i + 1).padStart(2, '0')),
    [daysInMonth]
  );

  const historyEntries = useMemo(() => {
    return attendance
      .filter((a) => a.userId === historyUserId && a.date.startsWith(selectedMonth))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [attendance, historyUserId, selectedMonth]);

  const exportCsv = () => {
    const rows =
      subView === 'DAILY'
        ? filteredStaff.map((u) => {
            const entry = attendance.find((a) => a.userId === u.id && a.date === selectedDate);
            return [
              selectedDate,
              u.employeeId || u.id,
              u.name,
              u.role,
              entry?.status || 'NOT_MARKED',
              entry?.checkInTime || '-',
              entry?.checkOutTime || '-',
              String(entry?.lateMinutes || 0),
              String(entry?.earlyLeavingMinutes || 0),
              String(entry?.overtimeMinutes || 0),
              entry?.exceptionApproved ? 'WAIVED' : 'NO',
              (entry?.note || '').replace(/,/g, ';'),
            ];
          })
        : attendance
            .filter((a) => a.date.startsWith(selectedMonth))
            .map((a) => [
              a.date,
              a.userId,
              a.userName,
              a.role,
              a.status,
              a.checkInTime || '-',
              a.checkOutTime || '-',
              String(a.lateMinutes || 0),
              String(a.earlyLeavingMinutes || 0),
              String(a.overtimeMinutes || 0),
              a.exceptionApproved ? 'WAIVED' : 'NO',
              (a.note || '').replace(/,/g, ';'),
            ]);
    const header = [
      'Date',
      'EmployeeID',
      'Name',
      'Role',
      'Status',
      'CheckIn',
      'CheckOut',
      'LateMins',
      'EarlyMins',
      'OTMins',
      'ExceptionWaived',
      'Note',
    ];
    const csv = [header, ...rows].map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance_${subView === 'DAILY' ? selectedDate : selectedMonth}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    const doc = new jsPDF({ orientation: 'landscape' });
    doc.setFontSize(14);
    doc.text(`${companySettings.companyName} — Attendance Register`, 14, 16);
    doc.setFontSize(10);
    doc.text(`Period: ${subView === 'DAILY' ? selectedDate : selectedMonth} | Generated: ${new Date().toLocaleString()}`, 14, 23);

    let y = 32;
    doc.setFontSize(8);
    doc.text('EmpID / Name', 14, y);
    doc.text('Role', 80, y);
    doc.text('Date', 112, y);
    doc.text('Status', 138, y);
    doc.text('In / Out', 175, y);
    doc.text('Late / OT', 210, y);
    doc.text('Remarks', 240, y);
    y += 5;
    doc.line(14, y - 2, 282, y - 2);

    const list =
      subView === 'DAILY'
        ? filteredStaff.map((u) => {
            const e = attendance.find((a) => a.userId === u.id && a.date === selectedDate);
            return {
              emp: `${u.employeeId || u.id} ${u.name}`,
              role: u.role,
              date: selectedDate,
              status: e?.status || 'NOT_MARKED',
              io: `${e?.checkInTime || '--'} / ${e?.checkOutTime || '--'}`,
              lo: `${e?.lateMinutes || 0}m / ${e?.overtimeMinutes || 0}m`,
              note: e?.note || e?.modificationReason || '',
            };
          })
        : attendance
            .filter((a) => a.date.startsWith(selectedMonth))
            .slice(0, 60)
            .map((e) => ({
              emp: e.userName,
              role: e.role,
              date: e.date,
              status: e.status,
              io: `${e.checkInTime || '--'} / ${e.checkOutTime || '--'}`,
              lo: `${e.lateMinutes || 0}m / ${e.overtimeMinutes || 0}m`,
              note: e.note || '',
            }));

    for (const row of list) {
      if (y > 190) {
        doc.addPage();
        y = 18;
      }
      doc.text(row.emp.slice(0, 30), 14, y);
      doc.text(row.role, 80, y);
      doc.text(row.date, 112, y);
      doc.text(row.status, 138, y);
      doc.text(row.io, 175, y);
      doc.text(row.lo, 210, y);
      doc.text((row.note || '-').slice(0, 22), 240, y);
      y += 6;
    }
    doc.save(`attendance_${subView === 'DAILY' ? selectedDate : selectedMonth}.pdf`);
  };

  return (
    <div className="space-y-4">
      {/* Header & Sub-View Switcher */}
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--erp-text)] flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-[var(--erp-primary)]" />
            स्टाफ हाजिरी रजिस्टर व अटेंडेंस मैट्रिक्स (Attendance Engine)
          </h2>
          <p className="text-xs text-[var(--erp-muted)]">
            11 अटेंडेंस स्टेटस · Check-In/Out · लेट/OT मिनट · Exception Waiver · ऑडिट-सेफ संशोधन कारण
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['DAILY', 'MATRIX', 'HISTORY'] as const).map((view) => (
            <button
              key={view}
              onClick={() => setSubView(view)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                subView === view
                  ? 'bg-[var(--erp-primary)] text-white'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-80'
              }`}
            >
              {view === 'DAILY' && 'दैनिक रजिस्टर (Daily)'}
              {view === 'MATRIX' && 'मासिक कैलेंडर (Matrix)'}
              {view === 'HISTORY' && 'कर्मचारी इतिहास (History)'}
            </button>
          ))}
          <button
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] flex items-center gap-1.5 hover:opacity-80"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            onClick={exportPdf}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] flex items-center gap-1.5 hover:opacity-80"
          >
            <FileText className="w-3.5 h-3.5" /> Print PDF
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            {errorMsg}
          </span>
          <button onClick={() => setErrorMsg(null)} className="text-xs underline">बंद करें</button>
        </div>
      )}

      {/* Daily KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'हाजिर (Present/WFH)', value: dailySummary.present, tone: 'text-emerald-600 dark:text-emerald-400' },
          { label: 'लेट आगमन (Late)', value: dailySummary.late, tone: 'text-orange-600 dark:text-orange-400' },
          { label: 'आधा दिन / जल्दी छुट्टी', value: dailySummary.halfDay, tone: 'text-amber-600 dark:text-amber-400' },
          { label: 'गैरहाजिर (Absent)', value: dailySummary.absent, tone: 'text-rose-600 dark:text-rose-400' },
          { label: 'छुट्टी पर (On Leave)', value: dailySummary.onLeave, tone: 'text-blue-600 dark:text-blue-400' },
          { label: 'अचिह्नित (Unmarked)', value: dailySummary.unmarked, tone: 'text-[var(--erp-muted)]' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3">
            <div className="text-[11px] font-medium text-[var(--erp-muted)]">{kpi.label}</div>
            <div className={`text-xl font-bold tabular-nums mt-0.5 ${kpi.tone}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3 flex flex-wrap items-center gap-3">
        {subView === 'DAILY' ? (
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--erp-text)]">
            <Calendar className="w-4 h-4 text-[var(--erp-primary)]" />
            दिनांक:
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
            />
          </label>
        ) : (
          <label className="flex items-center gap-2 text-xs font-medium text-[var(--erp-text)]">
            <Calendar className="w-4 h-4 text-[var(--erp-primary)]" />
            माह:
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
            />
          </label>
        )}

        <div className="relative flex-1 min-w-[180px]">
          <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="नाम, Employee ID या फोन से खोजें..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
        >
          <option value="ALL">सभी भूमिकाएँ (All Roles)</option>
          <option value="SALESMAN">Salesman</option>
          <option value="BILLER">Biller</option>
          <option value="PACKER">Packer</option>
          <option value="DELIVERY_BOY">Delivery Boy</option>
          <option value="ADMIN">Admin</option>
          <option value="CUSTOM_EMPLOYEE">Custom Employee</option>
        </select>

        {subView === 'DAILY' && (
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
          >
            <option value="ALL">सभी स्टेटस</option>
            <option value="NOT_MARKED">Not Marked</option>
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        )}

        {subView === 'DAILY' && holidayForSelectedDate && (
          <div className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 rounded-lg px-2.5 py-1">
            अवकाश: {holidayForSelectedDate.name} ({holidayForSelectedDate.paid ? 'Paid' : 'Unpaid'})
          </div>
        )}
      </div>

      {/* DAILY VIEW */}
      {subView === 'DAILY' && (
        <div className="space-y-3">
          {/* Bulk Mark Toolbar */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                onClick={() =>
                  setBulkSelectedIds(
                    bulkSelectedIds.length === filteredStaff.length ? [] : filteredStaff.map((u) => u.id)
                  )
                }
                className="px-2.5 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold"
              >
                {bulkSelectedIds.length === filteredStaff.length && filteredStaff.length > 0
                  ? 'सब अनचुनें'
                  : `सभी चुनें (${filteredStaff.length})`}
              </button>
              <span className="font-semibold text-[var(--erp-text)] tabular-nums">
                चयनित: {bulkSelectedIds.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as AttendanceStatus)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <input
                type="time"
                value={bulkCheckIn}
                onChange={(e) => setBulkCheckIn(e.target.value)}
                className="px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
              />
              <input
                type="text"
                placeholder="बल्क नोट (वैकल्पिक)"
                value={bulkNote}
                onChange={(e) => setBulkNote(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs w-40"
              />
              <button
                onClick={handleBulkSubmit}
                disabled={isSaving || bulkSelectedIds.length === 0}
                className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white text-xs font-semibold disabled:opacity-50"
              >
                Bulk Mark Save
              </button>
            </div>
          </div>

          {/* Daily Table */}
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                    <th className="p-3 w-8">चुनें</th>
                    <th className="p-3">कर्मचारी व भूमिका</th>
                    <th className="p-3">हाजिरी स्टेटस</th>
                    <th className="p-3">Check-In / Check-Out</th>
                    <th className="p-3">Late / Early / OT</th>
                    <th className="p-3">छूट व संशोधन विवरण</th>
                    <th className="p-3 text-right">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {filteredStaff.map((u) => {
                    const entry = attendance.find((a) => a.userId === u.id && a.date === selectedDate);
                    const meta = entry ? STATUS_META[entry.status] : null;
                    const checked = bulkSelectedIds.includes(u.id);
                    return (
                      <tr key={u.id} className="hover:bg-[var(--erp-surface-2)]/60">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setBulkSelectedIds((prev) =>
                                e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                              )
                            }
                          />
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-[var(--erp-text)]">{u.name}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">
                            {u.employeeId || u.id} · {u.role} · {u.employmentStatus || u.status}
                          </div>
                        </td>
                        <td className="p-3">
                          {meta ? (
                            <span className={`font-bold ${meta.colorClass}`}>{meta.label}</span>
                          ) : (
                            <span className="text-[var(--erp-muted)] italic">Not Marked</span>
                          )}
                        </td>
                        <td className="p-3 tabular-nums text-[var(--erp-text)]">
                          {entry ? `${entry.checkInTime || '--'} → ${entry.checkOutTime || '--'}` : '--'}
                        </td>
                        <td className="p-3 tabular-nums text-[var(--erp-muted)]">
                          {entry ? (
                            <span>
                              Late: <strong className="text-[var(--erp-text)]">{entry.lateMinutes || 0}m</strong> · Early:{' '}
                              <strong className="text-[var(--erp-text)]">{entry.earlyLeavingMinutes || 0}m</strong> · OT:{' '}
                              <strong className="text-emerald-600 dark:text-emerald-400">{entry.overtimeMinutes || 0}m</strong>
                            </span>
                          ) : (
                            '--'
                          )}
                        </td>
                        <td className="p-3 max-w-[240px]">
                          {entry?.exceptionApproved && (
                            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                              ✓ Penalty Waived {entry.exceptionNote ? `(${entry.exceptionNote})` : ''}
                            </div>
                          )}
                          {entry?.modificationReason && (
                            <div className="text-[11px] text-amber-700 dark:text-amber-300 truncate" title={entry.modificationReason}>
                              Edit: {entry.modificationReason} · {entry.modifiedBy || 'Admin'}
                            </div>
                          )}
                          {entry?.note && (
                            <div className="text-[11px] text-[var(--erp-muted)] truncate" title={entry.note}>
                              {entry.note}
                            </div>
                          )}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => openMarkModal(u, selectedDate)}
                            className="px-2.5 py-1 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[var(--erp-text)] font-semibold hover:border-[var(--erp-primary)] inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            {entry ? 'बदलें' : 'मार्क करें'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MONTHLY MATRIX VIEW */}
      {subView === 'MATRIX' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--erp-text)]">
              मासिक कैलेंडर ग्रिड ({selectedMonth}) — किसी भी सेल पर क्लिक करके हाजिरी दर्ज/बदलें
            </span>
            <div className="flex flex-wrap gap-3 text-[11px] text-[var(--erp-muted)]">
              {STATUS_OPTIONS.slice(0, 8).map((s) => (
                <span key={s.value}>
                  <strong className={s.colorClass}>{s.short}</strong>={s.value.replace(/_/g, ' ')}
                </span>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
                  <th className="p-2 sticky left-0 bg-[var(--erp-surface-2)] min-w-[150px] z-10">कर्मचारी</th>
                  {matrixDayList.map((d) => (
                    <th key={d} className="p-1.5 text-center tabular-nums min-w-[30px] text-[var(--erp-muted)]">
                      {d}
                    </th>
                  ))}
                  <th className="p-2 text-right min-w-[60px]">P / A / L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--erp-border)]">
                {filteredStaff.map((u) => {
                  let pCount = 0;
                  let aCount = 0;
                  let lCount = 0;
                  return (
                    <tr key={u.id} className="hover:bg-[var(--erp-surface-2)]/50">
                      <td className="p-2 sticky left-0 bg-[var(--erp-surface)] font-semibold text-[var(--erp-text)] z-10 border-r border-[var(--erp-border)]">
                        <div className="truncate max-w-[140px]">{u.name}</div>
                        <div className="text-[10px] font-normal text-[var(--erp-muted)]">{u.role}</div>
                      </td>
                      {matrixDayList.map((d) => {
                        const dateStr = `${selectedMonth}-${d}`;
                        const entry = attendance.find((a) => a.userId === u.id && a.date === dateStr);
                        const holiday = companyHolidays.find((h) => h.date === dateStr);
                        const dayNum = new Date(`${dateStr}T00:00:00`).getDay();
                        const weeklyOffDay = u.weeklyOffDay ?? attendancePolicy?.defaultWeeklyOffDay ?? 0;
                        const isWeeklyOff = dayNum === weeklyOffDay;

                        if (entry) {
                          if (entry.status === 'PRESENT' || entry.status === 'WFH' || entry.status === 'LATE') pCount += 1;
                          else if (entry.status === 'ABSENT') aCount += 1;
                          else if (entry.status === 'HALF_DAY' || entry.status === 'EARLY_LEAVING') pCount += 0.5;
                          else lCount += 1;
                        }

                        const code = entry
                          ? STATUS_META[entry.status]?.short || 'P'
                          : holiday
                          ? 'H'
                          : isWeeklyOff
                          ? 'W'
                          : '·';
                        const cls = entry
                          ? STATUS_META[entry.status]?.colorClass || 'text-[var(--erp-text)]'
                          : holiday
                          ? 'text-indigo-500'
                          : isWeeklyOff
                          ? 'text-slate-400'
                          : 'text-[var(--erp-muted)]';

                        return (
                          <td key={d} className="p-0.5 text-center">
                            <button
                              onClick={() => openMarkModal(u, dateStr)}
                              title={`${u.name} · ${dateStr} · ${entry?.status || (holiday ? holiday.name : isWeeklyOff ? 'Weekly Off' : 'Unmarked')}`}
                              className={`w-7 h-7 rounded hover:bg-[var(--erp-surface-2)] font-bold tabular-nums ${cls}`}
                            >
                              {code}
                            </button>
                          </td>
                        );
                      })}
                      <td className="p-2 text-right font-semibold tabular-nums whitespace-nowrap text-[var(--erp-text)]">
                        {pCount} / {aCount} / {lCount}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* EMPLOYEE HISTORY VIEW */}
      {subView === 'HISTORY' && (
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Users className="w-4 h-4 text-[var(--erp-primary)]" />
            <span className="text-xs font-semibold text-[var(--erp-text)]">कर्मचारी चुनें:</span>
            <select
              value={historyUserId}
              onChange={(e) => setHistoryUserId(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs min-w-[220px]"
            >
              {staffList.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.employeeId || u.id} · {u.role})
                </option>
              ))}
            </select>
            <span className="text-xs text-[var(--erp-muted)]">
              कुल रिकॉर्ड ({selectedMonth}): <strong className="text-[var(--erp-text)] tabular-nums">{historyEntries.length}</strong>
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                  <th className="p-2.5">दिनांक</th>
                  <th className="p-2.5">स्टेटस</th>
                  <th className="p-2.5">समय (In/Out)</th>
                  <th className="p-2.5">Late / Early / OT</th>
                  <th className="p-2.5">संशोधन / कारण</th>
                  <th className="p-2.5 text-right">कार्रवाई</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--erp-border)]">
                {historyEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[var(--erp-muted)]">
                      इस माह में चयनित कर्मचारी की कोई हाजिरी प्रविष्टि नहीं मिली।
                    </td>
                  </tr>
                ) : (
                  historyEntries.map((entry) => {
                    const userObj = staffList.find((u) => u.id === entry.userId);
                    const meta = STATUS_META[entry.status];
                    return (
                      <tr key={entry.id}>
                        <td className="p-2.5 tabular-nums font-semibold text-[var(--erp-text)]">{entry.date}</td>
                        <td className={`p-2.5 font-bold ${meta?.colorClass || ''}`}>{meta?.label || entry.status}</td>
                        <td className="p-2.5 tabular-nums text-[var(--erp-text)]">
                          {entry.checkInTime || '--'} → {entry.checkOutTime || '--'}
                        </td>
                        <td className="p-2.5 tabular-nums text-[var(--erp-muted)]">
                          L:{entry.lateMinutes || 0}m · E:{entry.earlyLeavingMinutes || 0}m · OT:{entry.overtimeMinutes || 0}m
                        </td>
                        <td className="p-2.5 text-[var(--erp-muted)]">
                          {entry.modificationReason || entry.note || '-'}
                          {entry.exceptionApproved && <span className="ml-2 text-emerald-600 font-semibold">(Penalty Waived)</span>}
                        </td>
                        <td className="p-2.5 text-right">
                          {userObj && (
                            <button
                              onClick={() => openMarkModal(userObj, entry.date)}
                              className="px-2 py-1 rounded border border-[var(--erp-border)] text-xs font-semibold hover:border-[var(--erp-primary)]"
                            >
                              संपादित करें
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Mark / Edit Attendance Modal */}
      {modalTargetUser && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveAttendanceModal}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-[var(--erp-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--erp-text)] flex items-center gap-2">
                  <Clock className="w-4 h-4 text-[var(--erp-primary)]" />
                  {modalExisting ? 'हाजिरी सुधारें (Edit Attendance)' : 'हाजिरी दर्ज करें (Mark Attendance)'}
                </h3>
                <p className="text-xs text-[var(--erp-muted)]">
                  {modalTargetUser.name} · {modalTargetUser.role} · दिनांक {modalDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalTargetUser(null)}
                className="p-1 rounded-lg hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--erp-text)] mb-1">अटेंडेंस स्टेटस *</label>
                <select
                  value={modalForm.status}
                  onChange={(e) => setModalForm((f) => ({ ...f, status: e.target.value as AttendanceStatus }))}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Check-In समय</label>
                <input
                  type="time"
                  value={modalForm.checkInTime}
                  onChange={(e) => setModalForm((f) => ({ ...f, checkInTime: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Check-Out समय</label>
                <input
                  type="time"
                  value={modalForm.checkOutTime}
                  onChange={(e) => setModalForm((f) => ({ ...f, checkOutTime: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Late Minutes</label>
                <input
                  type="number"
                  min={0}
                  value={modalForm.lateMinutes}
                  onChange={(e) => setModalForm((f) => ({ ...f, lateMinutes: Number(e.target.value) }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Early Leaving (Mins)</label>
                <input
                  type="number"
                  min={0}
                  value={modalForm.earlyLeavingMinutes}
                  onChange={(e) => setModalForm((f) => ({ ...f, earlyLeavingMinutes: Number(e.target.value) }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Overtime (Minutes)</label>
                <input
                  type="number"
                  min={0}
                  value={modalForm.overtimeMinutes}
                  onChange={(e) => setModalForm((f) => ({ ...f, overtimeMinutes: Number(e.target.value) }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Correction Approval Status</label>
                <select
                  value={modalForm.correctionStatus}
                  onChange={(e) =>
                    setModalForm((f) => ({
                      ...f,
                      correctionStatus: e.target.value as 'APPROVED' | 'PENDING' | 'REJECTED',
                    }))
                  }
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                >
                  <option value="APPROVED">APPROVED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>

              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input
                  id="exceptionWaiverChk"
                  type="checkbox"
                  checked={modalForm.exceptionApproved}
                  onChange={(e) => setModalForm((f) => ({ ...f, exceptionApproved: e.target.checked }))}
                />
                <label htmlFor="exceptionWaiverChk" className="font-semibold text-[var(--erp-text)]">
                  Late / Early Penalty Exception Waiver (कटौती माफ करें)
                </label>
              </div>

              {modalForm.exceptionApproved && (
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">Exception Note</label>
                  <input
                    type="text"
                    value={modalForm.exceptionNote}
                    onChange={(e) => setModalForm((f) => ({ ...f, exceptionNote: e.target.value }))}
                    placeholder="जैसे: बीट विजिट में देर हो गई"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  />
                </div>
              )}

              {modalExisting && (
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-rose-600 dark:text-rose-400 mb-1">
                    संशोधन का कारण (Mandatory Modification Reason) *
                  </label>
                  <input
                    type="text"
                    required
                    value={modalForm.modificationReason}
                    onChange={(e) => setModalForm((f) => ({ ...f, modificationReason: e.target.value }))}
                    placeholder="उदा: बायोमेट्रिक मिस / फील्ड विजिट स्वीकृति"
                    className="w-full px-3 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block font-semibold text-[var(--erp-text)] mb-1">टिप्पणी (Note)</label>
                <input
                  type="text"
                  value={modalForm.note}
                  onChange={(e) => setModalForm((f) => ({ ...f, note: e.target.value }))}
                  placeholder="वैकल्पिक विवरण"
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
              <button
                type="button"
                onClick={() => setModalTargetUser(null)}
                className="px-4 py-2 rounded-lg border border-[var(--erp-border)] text-xs font-semibold text-[var(--erp-text)]"
              >
                रद्द करें
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white text-xs font-semibold disabled:opacity-50"
              >
                {isSaving ? 'सेव हो रहा है...' : 'हाजिरी सेव करें'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
