import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Calculator,
  CheckCircle2,
  CreditCard,
  FileDown,
  Lock,
  Plus,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Wallet,
  X,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { useApp } from '../../context/AppContext';
import { AttendanceRulePolicy, PayrollAdjustment, PayrollRecord, SalaryAdvance } from '../../types';

export const AdminPayrollTab: React.FC = () => {
  const {
    users,
    attendancePolicy,
    salaryAdvances,
    payrollRecords,
    companySettings,
    updateAttendancePolicy,
    createSalaryAdvance,
    updateSalaryAdvance,
    previewMonthlyPayroll,
    generateMonthlyPayroll,
    payrollRecordAction,
  } = useApp();

  const staffList = useMemo(() => users.filter((u) => u.role !== 'RETAILER'), [users]);
  const [subView, setSubView] = useState<'PAYROLL_RUN' | 'ADVANCES' | 'RULES'>('PAYROLL_RUN');
  const [selectedMonth, setSelectedMonth] = useState(new Date().toISOString().slice(0, 7));

  const [previewRows, setPreviewRows] = useState<PayrollRecord[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Mark Paid Modal
  const [payModalRecord, setPayModalRecord] = useState<PayrollRecord | null>(null);
  const [payForm, setPayForm] = useState({
    paymentMode: 'BANK_TRANSFER' as NonNullable<PayrollRecord['paymentMode']>,
    paymentReference: '',
  });

  // Post-Lock Adjustment Modal
  const [adjModalRecord, setAdjModalRecord] = useState<PayrollRecord | null>(null);
  const [adjForm, setAdjForm] = useState({
    type: 'BONUS' as PayrollAdjustment['type'],
    amount: 500,
    reason: '',
  });

  // Advance Form
  const [advForm, setAdvForm] = useState({
    userId: staffList[0]?.id || '',
    amount: 5000,
    monthlyRecoveryAmount: 1000,
    date: new Date().toISOString().slice(0, 10),
    reason: '',
  });

  // Manual Advance Recovery Modal
  const [recoverTarget, setRecoverTarget] = useState<SalaryAdvance | null>(null);
  const [recoverAmount, setRecoverAmount] = useState(0);

  // Policy Rules Form
  const [policyForm, setPolicyForm] = useState<AttendanceRulePolicy>(
    attendancePolicy || {
      shiftStartTime: '09:30',
      shiftEndTime: '18:30',
      officeGraceMinutes: 15,
      fieldGraceMinutes: 30,
      halfDayThresholdMinutes: 120,
      earlyLeavingThresholdMinutes: 60,
      maxFreeLatePerMonth: 3,
      lateDeductionType: 'HALF_DAY_AFTER_LIMIT',
      fixedLatePenaltyAmount: 100,
      perMinutePenaltyAmount: 5,
      defaultWeeklyOffDay: 0,
      defaultPaidLeavesPerMonth: 1,
      defaultPaidLeavesPerYear: 12,
      carryForwardEnabled: true,
      payrollDivisorMode: 'CALENDAR_DAYS',
      overtimeRatePerHour: 120,
    }
  );

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4500);
  };

  const monthRecords = useMemo(
    () => payrollRecords.filter((p) => p.month === selectedMonth),
    [payrollRecords, selectedMonth]
  );

  const activeRows = previewRows || monthRecords;

  const totals = useMemo(() => {
    return activeRows.reduce(
      (acc, r) => ({
        gross: acc.gross + r.grossPayable,
        net: acc.net + r.netPayable,
        deductions: acc.deductions + r.lateDeductionAmount + r.unpaidLeaveDeduction + r.advanceRecoveryAmount,
        paid: acc.paid + (r.status === 'PAID' ? r.netPayable : 0),
        pending: acc.pending + (r.status !== 'PAID' ? r.netPayable : 0),
      }),
      { gross: 0, net: 0, deductions: 0, paid: 0, pending: 0 }
    );
  }, [activeRows]);

  const handlePreview = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const rows = await previewMonthlyPayroll(selectedMonth);
      setPreviewRows(rows);
      notify(`${selectedMonth} माह का लाइव सैलरी प्रीव्यू (${rows.length} कर्मचारी) तैयार है।`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerate = async () => {
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await generateMonthlyPayroll(selectedMonth);
      if (!res.success) {
        setErrorMsg(res.error || 'Payroll generation failed');
        return;
      }
      setPreviewRows(null);
      notify(
        `${selectedMonth} का पेरोल जनरेट हुआ (Created/Updated: ${res.createdCount ?? 0}, Locked Skipped: ${res.skippedLockedCount ?? 0}).`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApproveLock = async (rec: PayrollRecord) => {
    setBusy(true);
    try {
      const res = await payrollRecordAction(rec.id, 'APPROVE');
      if (!res.success) {
        setErrorMsg(res.error || 'Approve failed');
        return;
      }
      notify(`${rec.userName} का पेरोल लॉक/स्वीकृत हो गया।`);
    } finally {
      setBusy(false);
    }
  };

  const handleMarkPaidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalRecord) return;
    setBusy(true);
    try {
      const res = await payrollRecordAction(payModalRecord.id, 'MARK_PAID', {
        paymentMode: payForm.paymentMode,
        paymentReference: payForm.paymentReference.trim(),
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Payment marking failed');
        return;
      }
      setPayModalRecord(null);
      setPayForm({ paymentMode: 'BANK_TRANSFER', paymentReference: '' });
      notify(`${payModalRecord.userName} को वेतन भुगतान (PAID) दर्ज हुआ व EMI अपडेट हो गई।`);
    } finally {
      setBusy(false);
    }
  };

  const handleAddAdjustmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjModalRecord || !adjForm.reason.trim()) {
      setErrorMsg('बोनस/एरियर/कटौती का कारण अनिवार्य है।');
      return;
    }
    setBusy(true);
    try {
      const res = await payrollRecordAction(adjModalRecord.id, 'ADD_ADJUSTMENT', {
        type: adjForm.type,
        amount: Number(adjForm.amount),
        reason: adjForm.reason.trim(),
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Adjustment failed');
        return;
      }
      setAdjModalRecord(null);
      setAdjForm({ type: 'BONUS', amount: 500, reason: '' });
      notify('पोस्ट-लॉक एडजस्टमेंट जोड़ा गया।');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!advForm.userId || !advForm.reason.trim() || advForm.amount <= 0) {
      setErrorMsg('कर्मचारी, राशि और कारण सही दर्ज करें।');
      return;
    }
    setBusy(true);
    try {
      const res = await createSalaryAdvance({
        userId: advForm.userId,
        amount: Number(advForm.amount),
        monthlyRecoveryAmount: Number(advForm.monthlyRecoveryAmount),
        date: advForm.date,
        reason: advForm.reason.trim(),
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Advance creation failed');
        return;
      }
      setAdvForm((p) => ({ ...p, reason: '' }));
      notify('वेतन अग्रिम (Salary Advance) व मासिक EMI दर्ज हो गई।');
    } finally {
      setBusy(false);
    }
  };

  const handleManualRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverTarget || recoverAmount <= 0) return;
    setBusy(true);
    try {
      const res = await updateSalaryAdvance(recoverTarget.id, {
        manualRecoverAmount: Number(recoverAmount),
      });
      if (!res.success) {
        setErrorMsg(res.error || 'Recovery failed');
        return;
      }
      setRecoverTarget(null);
      notify('अग्रिम रिकवरी अपडेट हो गई।');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await updateAttendancePolicy(policyForm);
      if (!res.success) {
        setErrorMsg(res.error || 'Policy update failed');
        return;
      }
      notify('लेट कटौती व पेरोल कैलकुलेशन नियम सुरक्षित हो गए।');
    } finally {
      setBusy(false);
    }
  };

  const printPaySlip = (rec: PayrollRecord) => {
    const emp = users.find((u) => u.id === rec.userId);
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text(companySettings.companyName || 'Monika Industries', 14, 18);
    doc.setFontSize(9);
    doc.text(`${companySettings.address}, ${companySettings.cityStatePin}`, 14, 24);
    doc.text(`GSTIN: ${companySettings.gstNumber} · Salary Slip for ${rec.month}`, 14, 29);
    doc.line(14, 33, 196, 33);

    doc.setFontSize(11);
    doc.text(`Employee: ${rec.userName} (${rec.employeeId || rec.userId})`, 14, 42);
    doc.text(`Role / Designation: ${rec.role}`, 14, 48);
    doc.text(`Salary Type: ${rec.salaryType}`, 14, 54);
    doc.text(`Bank Account: ${emp?.bankName || '-'} · A/C ${emp?.bankAccountNumber || 'Protected'} · IFSC ${emp?.bankIfsc || '-'}`, 14, 60);
    doc.text(`Status: ${rec.status}${rec.paymentReference ? ` · Ref: ${rec.paymentReference}` : ''}`, 14, 66);

    doc.line(14, 72, 196, 72);
    doc.setFontSize(10);
    doc.text('Attendance Breakdown', 14, 80);
    doc.setFontSize(9);
    doc.text(`Month Days: ${rec.totalMonthDays}   Present: ${rec.presentDays}   Half Day: ${rec.halfDays}`, 14, 87);
    doc.text(`Weekly Off: ${rec.weeklyOffDays}   Paid Holiday: ${rec.paidHolidayDays}   Paid Leave: ${rec.paidLeaveDays}`, 14, 93);
    doc.text(`Unpaid Leave: ${rec.unpaidLeaveDays}   Absent: ${rec.absentDays}   Deductible Lates: ${rec.deductibleLateCount}/${rec.lateCount}`, 14, 99);

    doc.line(14, 105, 196, 105);
    doc.setFontSize(10);
    doc.text('Earnings & Deductions (INR)', 14, 113);
    doc.setFontSize(9);
    const rows: [string, string][] = [
      ['Base / Monthly Rate', `Rs. ${rec.baseSalary.toLocaleString('en-IN')}`],
      [`Overtime (${rec.overtimeHours} hrs)`, `+ Rs. ${rec.overtimeAmount.toLocaleString('en-IN')}`],
      ['Incentive / Bonus / Arrears', `+ Rs. ${(rec.incentiveAmount + rec.bonusAmount).toLocaleString('en-IN')}`],
      ['Gross Payable', `Rs. ${rec.grossPayable.toLocaleString('en-IN')}`],
      ['Unpaid / Absent Deduction', `- Rs. ${rec.unpaidLeaveDeduction.toLocaleString('en-IN')}`],
      ['Late Arrival Deduction', `- Rs. ${rec.lateDeductionAmount.toLocaleString('en-IN')}`],
      ['Advance EMI Recovery', `- Rs. ${rec.advanceRecoveryAmount.toLocaleString('en-IN')}`],
    ];
    let y = 121;
    for (const [k, v] of rows) {
      doc.text(k, 16, y);
      doc.text(v, 192, y, { align: 'right' });
      y += 7;
    }
    doc.line(14, y, 196, y);
    y += 8;
    doc.setFontSize(12);
    doc.text('NET PAYABLE SALARY', 16, y);
    doc.text(`Rs. ${rec.netPayable.toLocaleString('en-IN')}`, 192, y, { align: 'right' });

    if (rec.adjustments.length > 0) {
      y += 12;
      doc.setFontSize(9);
      doc.text('Post-Lock Adjustments:', 14, y);
      y += 6;
      for (const adj of rec.adjustments) {
        doc.text(`• ${adj.type}: Rs. ${adj.amount} — ${adj.reason} (${adj.addedBy})`, 16, y);
        y += 5;
      }
    }
    doc.save(`SalarySlip_${rec.userName.replace(/\s+/g, '_')}_${rec.month}.pdf`);
  };

  return (
    <div className="space-y-4">
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--erp-text)] flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[var(--erp-primary)]" />
            मासिक वेतन, लेट कटौती व एडवांस रिकवरी (Payroll Engine)
          </h2>
          <p className="text-xs text-[var(--erp-muted)]">
            Paid Holiday &gt; Weekly Off &gt; Attendance &gt; Leave · ऑटो EMI कटौती · लॉक व पोस्ट-लॉक एडजस्टमेंट · PDF पे-स्लिप
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['PAYROLL_RUN', 'ADVANCES', 'RULES'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setSubView(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                subView === tab
                  ? 'bg-[var(--erp-primary)] text-white'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:opacity-80'
              }`}
            >
              {tab === 'PAYROLL_RUN' && 'मासिक पेरोल रन'}
              {tab === 'ADVANCES' && `सैलरी एडवांस / EMI (${salaryAdvances.filter((a) => a.status === 'ACTIVE').length})`}
              {tab === 'RULES' && 'लेट कटौती व पेरोल नियम'}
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

      {/* SUBVIEW 1: MONTHLY PAYROLL RUN */}
      {subView === 'PAYROLL_RUN' && (
        <div className="space-y-4">
          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-semibold text-[var(--erp-text)] flex items-center gap-2">
                वेतन माह (Month):
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setPreviewRows(null);
                  }}
                  className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs"
                />
              </label>
              {previewRows && (
                <span className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                  ● लाइव फॉर्मूला प्रीव्यू मोड (अभी DB में सेव/लॉक नहीं है)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handlePreview}
                disabled={busy}
                className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-xs font-semibold flex items-center gap-1.5 hover:border-[var(--erp-primary)]"
              >
                <Calculator className="w-3.5 h-3.5" /> Preview Formula
              </button>
              <button
                onClick={handleGenerate}
                disabled={busy}
                className="px-3.5 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Generate & Save Drafts
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'कुल देय वेतन (Net Payable)', val: totals.net, tone: 'text-[var(--erp-text)]' },
              { label: 'कुल कटौती + एडवांस EMI', val: totals.deductions, tone: 'text-rose-600 dark:text-rose-400' },
              { label: 'भुगतान हो चुका (Paid)', val: totals.paid, tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'भुगतान शेष (Pending)', val: totals.pending, tone: 'text-amber-600 dark:text-amber-400' },
            ].map((k) => (
              <div key={k.label} className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3">
                <div className="text-[11px] text-[var(--erp-muted)]">{k.label}</div>
                <div className={`text-lg font-bold tabular-nums mt-0.5 ${k.tone}`}>
                  ₹{k.val.toLocaleString('en-IN')}
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                    <th className="p-3">कर्मचारी</th>
                    <th className="p-3 text-right">Base Salary</th>
                    <th className="p-3 text-right">P / HD / WO+H / PL / A</th>
                    <th className="p-3 text-right">Lates (Ded)</th>
                    <th className="p-3 text-right">Deductions</th>
                    <th className="p-3 text-right">OT / Bonus</th>
                    <th className="p-3 text-right">EMI Rec.</th>
                    <th className="p-3 text-right">Net Payable</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {activeRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-[var(--erp-muted)]">
                        {selectedMonth} के लिए अभी कोई पेरोल जनरेट नहीं है। पहले <strong>Preview Formula</strong> या <strong>Generate & Save Drafts</strong> चलाएं।
                      </td>
                    </tr>
                  ) : (
                    activeRows.map((rec) => {
                      const totalDed = rec.lateDeductionAmount + rec.unpaidLeaveDeduction;
                      const totalAdd = rec.overtimeAmount + rec.incentiveAmount + rec.bonusAmount;
                      return (
                        <tr key={rec.id} className="hover:bg-[var(--erp-surface-2)]/50">
                          <td className="p-3">
                            <div className="font-semibold text-[var(--erp-text)]">{rec.userName}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              {rec.role} · {rec.salaryType}
                            </div>
                          </td>
                          <td className="p-3 text-right tabular-nums text-[var(--erp-text)]">
                            ₹{rec.baseSalary.toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right tabular-nums text-[var(--erp-muted)]">
                            {rec.presentDays} / {rec.halfDays} / {rec.weeklyOffDays + rec.paidHolidayDays} / {rec.paidLeaveDays} /{' '}
                            <span className="text-rose-600">{rec.absentDays + rec.unpaidLeaveDays}</span>
                          </td>
                          <td className="p-3 text-right tabular-nums">
                            {rec.lateCount} (<span className="text-rose-600">{rec.deductibleLateCount}</span>)
                          </td>
                          <td className="p-3 text-right tabular-nums text-rose-600 dark:text-rose-400">
                            -₹{totalDed.toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                            +₹{totalAdd.toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right tabular-nums text-amber-600 dark:text-amber-400">
                            -₹{rec.advanceRecoveryAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 text-right tabular-nums font-bold text-[var(--erp-text)]">
                            ₹{rec.netPayable.toLocaleString('en-IN')}
                          </td>
                          <td className="p-3 font-bold">
                            <span
                              className={
                                rec.status === 'PAID'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : rec.status === 'APPROVED'
                                  ? 'text-blue-600 dark:text-blue-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }
                            >
                              {rec.status}
                            </span>
                            {rec.paymentReference && (
                              <div className="text-[10px] font-normal text-[var(--erp-muted)]">
                                {rec.paymentMode} · {rec.paymentReference}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            {previewRows ? (
                              <span className="text-[11px] text-[var(--erp-muted)] italic">Preview Only</span>
                            ) : (
                              <div className="inline-flex flex-wrap justify-end gap-1.5">
                                {rec.status === 'DRAFT' && (
                                  <button
                                    onClick={() => handleApproveLock(rec)}
                                    disabled={busy}
                                    className="px-2 py-1 rounded bg-blue-600 text-white font-semibold inline-flex items-center gap-1"
                                  >
                                    <Lock className="w-3 h-3" /> Approve/Lock
                                  </button>
                                )}
                                {rec.status === 'APPROVED' && (
                                  <>
                                    <button
                                      onClick={() => setAdjModalRecord(rec)}
                                      className="px-2 py-1 rounded border border-[var(--erp-border)] text-[var(--erp-text)] font-semibold"
                                    >
                                      + Adjust
                                    </button>
                                    <button
                                      onClick={() => {
                                        setPayModalRecord(rec);
                                        setPayForm({ paymentMode: 'BANK_TRANSFER', paymentReference: '' });
                                      }}
                                      className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold inline-flex items-center gap-1"
                                    >
                                      <CreditCard className="w-3 h-3" /> Mark Paid
                                    </button>
                                  </>
                                )}
                                <button
                                  onClick={() => printPaySlip(rec)}
                                  title="Download Pay Slip PDF"
                                  className="px-2 py-1 rounded border border-[var(--erp-border)] text-[var(--erp-text)] inline-flex items-center gap-1 hover:border-[var(--erp-primary)]"
                                >
                                  <FileDown className="w-3 h-3" /> Slip
                                </button>
                              </div>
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
        </div>
      )}

      {/* SUBVIEW 2: SALARY ADVANCES & EMI RECOVERY */}
      {subView === 'ADVANCES' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form
            onSubmit={handleCreateAdvance}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 space-y-3 text-xs"
          >
            <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-2">
              <Banknote className="w-4 h-4 text-[var(--erp-primary)]" />
              नया सैलरी एडवांस जारी करें
            </h3>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">कर्मचारी *</label>
              <select
                value={advForm.userId}
                onChange={(e) => setAdvForm((f) => ({ ...f, userId: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                {staffList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">कुल राशि (₹) *</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={advForm.amount}
                  onChange={(e) => setAdvForm((f) => ({ ...f, amount: Number(e.target.value) }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">मासिक EMI (₹)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={advForm.monthlyRecoveryAmount}
                  onChange={(e) => setAdvForm((f) => ({ ...f, monthlyRecoveryAmount: Number(e.target.value) }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">दिनांक</label>
              <input
                type="date"
                value={advForm.date}
                onChange={(e) => setAdvForm((f) => ({ ...f, date: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">कारण *</label>
              <input
                type="text"
                required
                value={advForm.reason}
                onChange={(e) => setAdvForm((f) => ({ ...f, reason: e.target.value }))}
                placeholder="जैसे: पारिवारिक कार्य / मेडिकल सहायता"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
            >
              Advance दर्ज करें
            </button>
          </form>

          <div className="lg:col-span-2 bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)]">
                    <th className="p-3">कर्मचारी / दिनांक</th>
                    <th className="p-3 text-right">अग्रिम राशि</th>
                    <th className="p-3 text-right">मासिक EMI</th>
                    <th className="p-3 text-right">वसूल / शेष</th>
                    <th className="p-3">स्टेटस</th>
                    <th className="p-3 text-right">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {salaryAdvances.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-[var(--erp-muted)]">
                        कोई सैलरी एडवांस रिकॉर्ड नहीं है।
                      </td>
                    </tr>
                  ) : (
                    salaryAdvances.map((adv) => (
                      <tr key={adv.id}>
                        <td className="p-3">
                          <div className="font-semibold text-[var(--erp-text)]">{adv.userName}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">
                            {adv.date} · {adv.reason}
                          </div>
                        </td>
                        <td className="p-3 text-right tabular-nums font-semibold">
                          ₹{adv.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-right tabular-nums text-[var(--erp-muted)]">
                          ₹{adv.monthlyRecoveryAmount.toLocaleString('en-IN')}/mo
                        </td>
                        <td className="p-3 text-right tabular-nums">
                          <div className="text-emerald-600 dark:text-emerald-400">Rec: ₹{adv.recoveredAmount.toLocaleString('en-IN')}</div>
                          <div className="font-bold text-rose-600 dark:text-rose-400">Bal: ₹{adv.balanceAmount.toLocaleString('en-IN')}</div>
                        </td>
                        <td className="p-3 font-bold">{adv.status}</td>
                        <td className="p-3 text-right">
                          {adv.status === 'ACTIVE' && (
                            <div className="inline-flex gap-1.5">
                              <button
                                onClick={() => {
                                  setRecoverTarget(adv);
                                  setRecoverAmount(Math.min(adv.monthlyRecoveryAmount, adv.balanceAmount));
                                }}
                                className="px-2 py-1 rounded bg-emerald-600 text-white font-semibold"
                              >
                                Recover
                              </button>
                              <button
                                onClick={() => updateSalaryAdvance(adv.id, { status: 'CANCELLED' })}
                                className="px-2 py-1 rounded border border-[var(--erp-border)] text-rose-600 font-semibold"
                              >
                                Cancel
                              </button>
                            </div>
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

      {/* SUBVIEW 3: LATE DEDUCTION & PAYROLL FORMULA RULES */}
      {subView === 'RULES' && (
        <form
          onSubmit={handleSaveRules}
          className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
              <Settings2 className="w-4 h-4 text-[var(--erp-primary)]" />
              लेट कटौती, ग्रेस पीरियड व सैलरी डिवाइजर नियम
            </h3>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
            >
              नियम सेव करें
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Shift Start Time</label>
              <input
                type="time"
                value={policyForm.shiftStartTime}
                onChange={(e) => setPolicyForm((f) => ({ ...f, shiftStartTime: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Shift End Time</label>
              <input
                type="time"
                value={policyForm.shiftEndTime}
                onChange={(e) => setPolicyForm((f) => ({ ...f, shiftEndTime: e.target.value }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Office Grace (Minutes)</label>
              <input
                type="number"
                min={0}
                value={policyForm.officeGraceMinutes}
                onChange={(e) => setPolicyForm((f) => ({ ...f, officeGraceMinutes: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Field Grace (Minutes)</label>
              <input
                type="number"
                min={0}
                value={policyForm.fieldGraceMinutes}
                onChange={(e) => setPolicyForm((f) => ({ ...f, fieldGraceMinutes: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Max Free Lates / Month</label>
              <input
                type="number"
                min={0}
                value={policyForm.maxFreeLatePerMonth}
                onChange={(e) => setPolicyForm((f) => ({ ...f, maxFreeLatePerMonth: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Late Deduction Mode</label>
              <select
                value={policyForm.lateDeductionType}
                onChange={(e) =>
                  setPolicyForm((f) => ({
                    ...f,
                    lateDeductionType: e.target.value as AttendanceRulePolicy['lateDeductionType'],
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                <option value="FIXED_PER_LATE">Fixed ₹ Penalty Per Extra Late</option>
                <option value="HALF_DAY_AFTER_LIMIT">0.5 Day Salary Per Extra Late</option>
                <option value="FULL_DAY_AFTER_LIMIT">1 Full Day Salary Per Extra Late</option>
                <option value="PER_MINUTE_DEDUCTION">Per-Minute Penalty Calculation</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Fixed Late Penalty (₹)</label>
              <input
                type="number"
                min={0}
                value={policyForm.fixedLatePenaltyAmount}
                onChange={(e) => setPolicyForm((f) => ({ ...f, fixedLatePenaltyAmount: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Per Minute Penalty (₹)</label>
              <input
                type="number"
                min={0}
                value={policyForm.perMinutePenaltyAmount}
                onChange={(e) => setPolicyForm((f) => ({ ...f, perMinutePenaltyAmount: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Payroll Divisor Mode</label>
              <select
                value={policyForm.payrollDivisorMode}
                onChange={(e) =>
                  setPolicyForm((f) => ({
                    ...f,
                    payrollDivisorMode: e.target.value as AttendanceRulePolicy['payrollDivisorMode'],
                  }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                <option value="CALENDAR_DAYS">Actual Calendar Days (28/30/31)</option>
                <option value="FIXED_30">Fixed 30 Days</option>
                <option value="WORKING_DAYS">Working Days Only (Excl. Weekly Off)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Overtime Rate / Hour (₹)</label>
              <input
                type="number"
                min={0}
                value={policyForm.overtimeRatePerHour}
                onChange={(e) => setPolicyForm((f) => ({ ...f, overtimeRatePerHour: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Half Day Late Threshold (Min)</label>
              <input
                type="number"
                min={0}
                value={policyForm.halfDayThresholdMinutes}
                onChange={(e) => setPolicyForm((f) => ({ ...f, halfDayThresholdMinutes: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Early Leaving Threshold (Min)</label>
              <input
                type="number"
                min={0}
                value={policyForm.earlyLeavingThresholdMinutes}
                onChange={(e) => setPolicyForm((f) => ({ ...f, earlyLeavingThresholdMinutes: Number(e.target.value) }))}
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
              />
            </div>
          </div>
        </form>
      )}

      {/* MARK PAID MODAL */}
      {payModalRecord && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleMarkPaidSubmit}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--erp-text)]">Mark Salary Paid</h3>
                <p className="text-[var(--erp-muted)]">
                  {payModalRecord.userName} · Net Payable: <strong>₹{payModalRecord.netPayable.toLocaleString('en-IN')}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setPayModalRecord(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">Payment Mode</label>
              <select
                value={payForm.paymentMode}
                onChange={(e) =>
                  setPayForm((f) => ({ ...f, paymentMode: e.target.value as NonNullable<PayrollRecord['paymentMode']> }))
                }
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              >
                <option value="BANK_TRANSFER">Bank Transfer (NEFT/IMPS)</option>
                <option value="UPI">UPI Transfer</option>
                <option value="CASH">Cash Payment</option>
                <option value="CHEQUE">Cheque</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">UTR / Cheque / Receipt Reference</label>
              <input
                type="text"
                required
                value={payForm.paymentReference}
                onChange={(e) => setPayForm((f) => ({ ...f, paymentReference: e.target.value }))}
                placeholder="जैसे: UTR202611170042 या CASH-NOV-01"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPayModalRecord(null)} className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)]">
                रद्द करें
              </button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
                भुगतान पक्का करें
              </button>
            </div>
          </form>
        </div>
      )}

      {/* POST-LOCK ADJUSTMENT MODAL */}
      {adjModalRecord && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleAddAdjustmentSubmit}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                  <SlidersHorizontal className="w-4 h-4 text-[var(--erp-primary)]" /> Post-Lock Payroll Adjustment
                </h3>
                <p className="text-[var(--erp-muted)]">
                  {adjModalRecord.userName} · {adjModalRecord.month}
                </p>
              </div>
              <button type="button" onClick={() => setAdjModalRecord(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">प्रकार</label>
                <select
                  value={adjForm.type}
                  onChange={(e) => setAdjForm((f) => ({ ...f, type: e.target.value as PayrollAdjustment['type'] }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
                >
                  <option value="BONUS">BONUS (+)</option>
                  <option value="INCENTIVE">INCENTIVE (+)</option>
                  <option value="ARREAR">ARREAR (+)</option>
                  <option value="DEDUCTION">DEDUCTION (-)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">राशि (₹)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={adjForm.amount}
                  onChange={(e) => setAdjForm((f) => ({ ...f, amount: Number(e.target.value) }))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[var(--erp-text)] mb-1">कारण *</label>
              <input
                type="text"
                required
                value={adjForm.reason}
                onChange={(e) => setAdjForm((f) => ({ ...f, reason: e.target.value }))}
                placeholder="जैसे: फेस्टिवल टारगेट अचीवमेंट बोनस"
                className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjModalRecord(null)} className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)]">
                रद्द करें
              </button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold">
                जोड़ें
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MANUAL ADVANCE RECOVERY MODAL */}
      {recoverTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleManualRecovery}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-xl text-xs"
          >
            <h3 className="text-base font-bold text-[var(--erp-text)]">Manual Advance Recovery</h3>
            <p className="text-[var(--erp-muted)]">
              {recoverTarget.userName} · शेष राशि: ₹{recoverTarget.balanceAmount.toLocaleString('en-IN')}
            </p>
            <input
              type="number"
              min={1}
              max={recoverTarget.balanceAmount}
              value={recoverAmount}
              onChange={(e) => setRecoverAmount(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRecoverTarget(null)} className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)]">
                रद्द करें
              </button>
              <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold">
                जमा करें
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
