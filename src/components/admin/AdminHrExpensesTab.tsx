import React, { useState } from 'react';
import { Users, Calendar, CheckCircle2, WalletCards } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AttendanceEntry } from '../../types';
import { ExpenseWorkspace } from '../common/ExpenseWorkspace';

export const AdminHrExpensesTab: React.FC = () => {
  const { users, attendance, staffExpenses, markAttendance } = useApp();

  const [section, setSection] = useState<'EXPENSES' | 'ATTENDANCE'>('EXPENSES');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [toast, setToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const staffList = users.filter((u) => u.role !== 'RETAILER');
  const pendingExpenses = staffExpenses.filter(
    (e) => e.status === 'PENDING' || e.status === 'PENDING_APPROVAL'
  );
  const totalMonthlyPayroll = staffList.reduce((s, u) => s + (u.salary || 0), 0);

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base flex items-center gap-2">
            <WalletCards className="w-5 h-5 text-blue-600" />
            <span>खर्च, रीइम्बर्समेंट व स्टाफ हाज़िरी केंद्र (Expenses & HR)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            कर्मचारी खर्च अनुमोदन, अलग रीइम्बर्समेंट भुगतान, दैनिक सीमा, डायरेक्ट बिज़नेस खर्च एवं हाज़िरी रजिस्टर
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 gap-1">
            <button
              type="button"
              onClick={() => setSection('EXPENSES')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                section === 'EXPENSES'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Expenses & Reimbursements ({pendingExpenses.length})
            </button>
            <button
              type="button"
              onClick={() => setSection('ATTENDANCE')}
              className={`px-3 py-1.5 rounded-md font-semibold ${
                section === 'ATTENDANCE'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Attendance & Salary Register
            </button>
          </div>
        </div>
      </div>

      {section === 'EXPENSES' ? (
        <ExpenseWorkspace initialTab="APPROVALS" />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs tabular-nums">
            <div className="p-4 rounded-xl bg-slate-900 text-white">
              <span className="text-slate-400 block">कुल सक्रिय स्टाफ</span>
              <strong className="text-xl font-bold font-mono mt-1 block">{staffList.length} कर्मचारी</strong>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 block">मासिक कुल वेतन (Payroll)</span>
              <strong className="text-xl font-bold font-mono text-slate-900 dark:text-slate-100 mt-1 block">
                ₹{totalMonthlyPayroll.toLocaleString('en-IN')}
              </strong>
            </div>
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-slate-500 block">दिनांक चुनें</span>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="mt-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
                />
              </div>
              <Calendar className="w-5 h-5 text-slate-400" />
            </div>
          </div>

          {toast && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{toast}</span>
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h4 className="font-semibold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>स्टाफ हाज़िरी व सैलरी रजिस्टर ({selectedDate})</span>
            </h4>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="p-3">कर्मचारी व रोल</th>
                    <th className="p-3 text-right">मासिक वेतन</th>
                    <th className="p-3 text-right">मासिक टारगेट</th>
                    <th className="p-3 text-center">आज की उपस्थिति</th>
                    <th className="p-3 text-center">हाज़िरी लगाएं</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {staffList.map((st) => {
                    const todayAtt = attendance.find((a) => a.userId === st.id && a.date === selectedDate);
                    return (
                      <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="p-3">
                          <div className="font-semibold text-slate-900 dark:text-slate-100">{st.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {st.role} · {st.phone}
                          </div>
                        </td>
                        <td className="p-3 text-right font-mono font-semibold">
                          ₹{(st.salary || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-right font-mono text-blue-600">
                          ₹{(st.monthlyTarget || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-center font-semibold">
                          <span
                            className={
                              todayAtt?.status === 'PRESENT'
                                ? 'text-emerald-700'
                                : todayAtt?.status === 'HALF_DAY'
                                ? 'text-amber-700'
                                : todayAtt
                                ? 'text-rose-600'
                                : 'text-slate-400'
                            }
                          >
                            {todayAtt ? `${todayAtt.status} (${todayAtt.checkInTime || '-'})` : 'अनुपस्थित / चिह्नित नहीं'}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center gap-1">
                            {(['PRESENT', 'HALF_DAY', 'LEAVE', 'ABSENT'] as AttendanceEntry['status'][]).map((statusVal) => (
                              <button
                                key={statusVal}
                                type="button"
                                onClick={async () => {
                                  await markAttendance({ userId: st.id, date: selectedDate, status: statusVal });
                                  notify(`${st.name} की हाज़िरी ${statusVal} दर्ज हो गई!`);
                                }}
                                className={`px-2 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                                  todayAtt?.status === statusVal
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {statusVal === 'PRESENT' ? 'P' : statusVal === 'HALF_DAY' ? 'HD' : statusVal === 'LEAVE' ? 'L' : 'A'}
                              </button>
                            ))}
                          </div>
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
    </div>
  );
};
