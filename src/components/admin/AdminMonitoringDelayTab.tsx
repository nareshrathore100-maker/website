import React, { useEffect, useState } from 'react';
import {
  Activity,
  Clock,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Eye,
  X,
  UserCheck,
  Send,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AttendanceEntry, LeaveRequest, User } from '../../types';

interface AdminMonitoringDelayTabProps {
  initialView?: 'OPS_LIVE' | 'MONITORING' | 'PENDING_WORK' | 'ATTENDANCE';
}

export const AdminMonitoringDelayTab: React.FC<AdminMonitoringDelayTabProps> = ({
  initialView = 'OPS_LIVE',
}) => {
  const {
    users,
    orders,
    payments,
    retailers,
    shopVisits,
    followUps,
    attendance,
    leaveRequests,
    dayClosings,
    reassignWork,
    markAttendance,
    submitLeaveRequest,
    resolveLeaveRequest,
    verifyDayClosing,
    switchRole,
    fetchMonitoringOperations,
  } = useApp();

  const [subView, setSubView] = useState<'OPS_LIVE' | 'MONITORING' | 'PENDING_WORK' | 'ATTENDANCE'>(initialView);
  const [drillUser, setDrillUser] = useState<User | null>(null);

  const [opsDate, setOpsDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [opsEmployeeId, setOpsEmployeeId] = useState<string>('');
  const [opsData, setOpsData] = useState<any>(null);
  const [opsLoading, setOpsLoading] = useState(false);

  const loadOpsMonitor = async (d = opsDate, emp = opsEmployeeId) => {
    setOpsLoading(true);
    const res = await fetchMonitoringOperations({ date: d || undefined, employeeId: emp || undefined });
    setOpsData(res);
    setOpsLoading(false);
  };

  useEffect(() => {
    if (subView === 'OPS_LIVE') {
      void loadOpsMonitor();
    }
  }, [subView]);

  // Reassignment Modal
  const [reassignFromUserId, setReassignFromUserId] = useState<string>('');
  const [reassignToUserId, setReassignToUserId] = useState<string>('');
  const [reassignTargetType, setReassignTargetType] = useState<'ORDERS' | 'SHOPS' | 'FOLLOWUPS' | 'COMPLAINTS' | 'ALL'>('ORDERS');
  const [reassignReason, setReassignReason] = useState('');

  // Attendance Quick Form
  const staffList = users.filter((u) => u.role !== 'RETAILER');
  const [attUserId, setAttUserId] = useState(staffList[0]?.id || '');
  const [attStatus, setAttStatus] = useState<AttendanceEntry['status']>('PRESENT');
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attNote, setAttNote] = useState('');

  // Leave Create Form
  const [leaveForm, setLeaveForm] = useState({
    userId: staffList.find((u) => u.role === 'SALESMAN')?.id || staffList[0]?.id || '',
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    leaveType: 'CASUAL' as LeaveRequest['leaveType'],
    reason: '',
    autoApprove: true,
  });

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3500);
  };

  const nowMs = Date.now();
  const isOlderThanHours = (iso: string | undefined, hours: number) => {
    if (!iso) return false;
    return nowMs - new Date(iso).getTime() > hours * 3600 * 1000;
  };

  const pendingOrders = orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED');
  const delayedOver24h = pendingOrders.filter((o) => isOlderThanHours(o.createdAt, 24));
  const idleOrders = pendingOrders.filter(
    (o) =>
      (o.status === 'PENDING_APPROVAL' || o.status === 'PENDING_PACKING' || o.status === 'PACKED') &&
      isOlderThanHours(o.createdAt, 12)
  );
  const pendingFollowUps = followUps.filter((f) => f.status === 'PENDING');

  const staffMetrics = staffList.map((u) => {
    let assigned = 0;
    let completed = 0;
    let pending = 0;
    let secondaryStat = '';

    if (u.role === 'SALESMAN') {
      const myShops = retailers.filter((r) => r.assignedSalesmanId === u.id);
      const myOrders = orders.filter((o) => o.salesmanId === u.id);
      const myCol = payments.filter((p) => p.collectorId === u.id && p.status === 'VERIFIED').reduce((s, p) => s + p.amount, 0);
      const myVisits = shopVisits.filter((v) => v.salesmanId === u.id).length;
      const myPendFu = pendingFollowUps.filter((f) => f.salesmanId === u.id).length;
      assigned = myShops.length;
      completed = myOrders.length;
      pending = myPendFu;
      secondaryStat = `${myVisits} Visits · ₹${Math.round(myCol).toLocaleString('en-IN')} Coll`;
    } else if (u.role === 'PACKER') {
      const mine = orders.filter((o) => o.packerId === u.id || (!o.packerId && ['PENDING_PACKING', 'PACKING_IN_PROGRESS', 'APPROVED'].includes(o.status)));
      const packed = orders.filter((o) => o.packerId === u.id && ['PACKED', 'BILLED_DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.status)).length;
      const open = mine.filter((o) => ['PENDING_PACKING', 'PACKING_IN_PROGRESS', 'APPROVED'].includes(o.status)).length;
      assigned = mine.length;
      completed = packed;
      pending = open;
      secondaryStat = `${packed} Packed Orders`;
    } else if (u.role === 'BILLER') {
      const toBill = orders.filter((o) => (o.billerId === u.id || !o.billerId) && ['PACKED', 'PENDING_BILLING'].includes(o.status)).length;
      const billed = orders.filter((o) => o.billerId === u.id || (o.busyInvoiceNumber && o.status !== 'CANCELLED')).length;
      assigned = toBill + billed;
      completed = billed;
      pending = toBill;
      secondaryStat = `${billed} BUSY Bills`;
    } else if (u.role === 'DELIVERY_BOY') {
      const assignedDel = orders.filter((o) => o.deliveryBoyId === u.id);
      const done = assignedDel.filter((o) => o.status === 'DELIVERED').length;
      const active = assignedDel.filter((o) => ['BILLED_DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status)).length;
      assigned = assignedDel.length;
      completed = done;
      pending = active;
      secondaryStat = `${u.assignedVehicle || 'Vehicle Unassigned'}`;
    } else {
      const openPend = orders.filter((o) => o.status === 'PENDING_APPROVAL').length;
      assigned = orders.length;
      completed = orders.filter((o) => o.status === 'DELIVERED').length;
      pending = openPend;
      secondaryStat = `${u.designation || u.role}`;
    }

    return { user: u, assigned, completed, pending, secondaryStat };
  });

  const handleReassignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!reassignToUserId) {
      setErrorMsg('कृपया नया कर्मचारी चुनें जिसे कार्य सौंपना है।');
      return;
    }
    const res = await reassignWork({
      fromUserId: reassignFromUserId || undefined,
      toUserId: reassignToUserId,
      targetType: reassignTargetType,
      reason: reassignReason.trim() || 'Admin work balancing & delay resolution',
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Work reassignment failed');
      return;
    }
    setReassignReason('');
    notify(`कार्य सफलतापूर्वक री-असाइन हो गया (Moved items: ${res.movedCount ?? 0})`);
  };

  const handleMarkAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attUserId) return;
    await markAttendance({
      userId: attUserId,
      date: attDate,
      status: attStatus,
      checkInTime: new Date().toTimeString().slice(0, 5),
      note: attNote.trim() || undefined,
    });
    setAttNote('');
    notify('उपस्थिति (Attendance) सुरक्षित दर्ज हो गई!');
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!leaveForm.userId || !leaveForm.reason.trim()) return;
    const res = await submitLeaveRequest({
      userId: leaveForm.userId,
      fromDate: leaveForm.fromDate,
      toDate: leaveForm.toDate,
      leaveType: leaveForm.leaveType,
      reason: leaveForm.reason.trim(),
      autoApprove: leaveForm.autoApprove,
    });
    if (!res.success) {
      setErrorMsg(res.error || 'Leave submission failed');
      return;
    }
    setLeaveForm((p) => ({ ...p, reason: '' }));
    notify('अवकाश रिकॉर्ड दर्ज/अपडेट हो गया!');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="mi-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[var(--erp-text)] flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#13A89E]" />
            <span>लाइव ऑपरेशन, ऑफलाइन सिंक, विलंब नियंत्रण व उपस्थिति (Live Operations Monitor)</span>
          </h2>
          <p className="text-xs text-[var(--erp-muted)] mt-0.5">
            Offline Sync Logs, Packer 5-Stage Queue, Delivery Duty &amp; Closings, &gt;24h विलंबित ऑर्डर व उपस्थिति
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            onClick={() => setSubView('OPS_LIVE')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              subView === 'OPS_LIVE' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            लाइव सिंक व पैकर/डिलीवरी
          </button>
          <button
            type="button"
            onClick={() => setSubView('MONITORING')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              subView === 'MONITORING' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            स्टाफ लाइव मॉनिटरिंग
          </button>
          <button
            type="button"
            onClick={() => setSubView('PENDING_WORK')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              subView === 'PENDING_WORK' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            लंबित व विलंबित कार्य ({pendingOrders.length})
          </button>
          <button
            type="button"
            onClick={() => setSubView('ATTENDANCE')}
            className={`px-3 py-2 rounded-xl font-bold cursor-pointer whitespace-nowrap ${
              subView === 'ATTENDANCE' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            उपस्थिति, अवकाश व डे-क्लोजिंग
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
        <div className="mi-card p-3.5">
          <span className="font-sans text-[var(--erp-muted)] block text-[11px]">कुल सक्रिय/लंबित ऑर्डर</span>
          <strong className="text-lg text-[var(--erp-text)]">{pendingOrders.length}</strong>
        </div>
        <div className="mi-card p-3.5">
          <span className="font-sans text-[var(--erp-muted)] block text-[11px]">&gt;24 घंटे विलंबित ऑर्डर</span>
          <strong className="text-lg text-rose-600 dark:text-rose-400">{delayedOver24h.length}</strong>
        </div>
        <div className="mi-card p-3.5">
          <span className="font-sans text-[var(--erp-muted)] block text-[11px]">निष्क्रिय / Idle ऑर्डर (&gt;12h)</span>
          <strong className="text-lg text-amber-600 dark:text-amber-300">{idleOrders.length}</strong>
        </div>
        <div className="mi-card p-3.5">
          <span className="font-sans text-[var(--erp-muted)] block text-[11px]">लंबित फॉलो-अप / अवकाश</span>
          <strong className="text-lg text-[#13A89E]">
            {pendingFollowUps.length} / {leaveRequests.filter((l) => l.status === 'PENDING').length}
          </strong>
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* SUBVIEW 0: LIVE OPS TELEMETRY (OFFLINE SYNC, PACKER 5-STAGE, DELIVERY CLOSING, PAYMENTS) */}
      {subView === 'OPS_LIVE' && (
        <div className="space-y-4 text-xs">
          <div className="mi-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={opsDate}
                onChange={(e) => {
                  setOpsDate(e.target.value);
                  void loadOpsMonitor(e.target.value, opsEmployeeId);
                }}
                className="mi-input font-mono"
              />
              <select
                value={opsEmployeeId}
                onChange={(e) => {
                  setOpsEmployeeId(e.target.value);
                  void loadOpsMonitor(opsDate, e.target.value);
                }}
                className="mi-input"
              >
                <option value="">All Staff / Roles</option>
                {staffList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => void loadOpsMonitor()}
              className="mi-btn-primary px-3 py-1.5 inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${opsLoading ? 'animate-spin' : ''}`} />
              <span>Refresh Operations Monitor</span>
            </button>
          </div>

          {opsData && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono tabular-nums">
                <div className="mi-card p-3">
                  <span className="font-sans text-[11px] text-[var(--erp-muted)] block">Pending Packing</span>
                  <strong className="text-lg text-amber-600 dark:text-amber-300">{opsData.packerQueues?.pendingPacking ?? 0}</strong>
                </div>
                <div className="mi-card p-3">
                  <span className="font-sans text-[11px] text-[var(--erp-muted)] block">Packing In Progress</span>
                  <strong className="text-lg text-sky-600 dark:text-sky-300">{opsData.packerQueues?.packingInProgress ?? 0}</strong>
                </div>
                <div className="mi-card p-3">
                  <span className="font-sans text-[11px] text-[var(--erp-muted)] block">Hold Orders</span>
                  <strong className="text-lg text-rose-600 dark:text-rose-400">{opsData.packerQueues?.hold ?? 0}</strong>
                </div>
                <div className="mi-card p-3">
                  <span className="font-sans text-[11px] text-[var(--erp-muted)] block">Packed – Bill Pending</span>
                  <strong className="text-lg text-[#13A89E]">{opsData.packerQueues?.completePackingBillPending ?? 0}</strong>
                </div>
                <div className="mi-card p-3">
                  <span className="font-sans text-[11px] text-[var(--erp-muted)] block">Packed History Billed</span>
                  <strong className="text-lg text-emerald-600 dark:text-emerald-400">{opsData.packerQueues?.packingHistoryBilled ?? 0}</strong>
                </div>
                <div className="mi-card p-3">
                  <span className="font-sans text-[11px] text-[var(--erp-muted)] block">Payments Pending Verify</span>
                  <strong className="text-lg text-rose-600 dark:text-rose-400">{opsData.pendingPaymentVerificationCount ?? 0}</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="mi-card p-4 space-y-2.5">
                  <h3 className="font-bold text-sm text-[var(--erp-text)]">Offline Sync Monitor (Users &amp; Logs)</h3>
                  {(!opsData.offlineSync?.userSummaries || opsData.offlineSync.userSummaries.length === 0) ? (
                    <p className="text-[var(--erp-muted)] py-4 text-center">No offline sync events recorded for selected filters.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {opsData.offlineSync.userSummaries.map((us: any) => (
                        <div key={us.userId} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between gap-2">
                          <div>
                            <div className="font-bold text-[var(--erp-text)]">{us.userName} ({us.userRole})</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">Last sync: {new Date(us.lastSyncAt).toLocaleString('en-IN')}</div>
                          </div>
                          <div className="text-right font-mono">
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">{us.syncedOrdersCount} Synced</span>
                            {us.conflictCount > 0 && <span className="block text-rose-600 font-bold">{us.conflictCount} Conflicts</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mi-card p-4 space-y-2.5">
                  <h3 className="font-bold text-sm text-[var(--erp-text)]">Delivery Duty &amp; Daily Closing Monitor ({opsData.date})</h3>
                  {(!opsData.deliveryMonitors || opsData.deliveryMonitors.length === 0) ? (
                    <p className="text-[var(--erp-muted)] py-4 text-center">No active delivery staff for selected filters.</p>
                  ) : (
                    <div className="space-y-2 max-h-60 overflow-y-auto">
                      {opsData.deliveryMonitors.map((dm: any) => (
                        <div key={dm.deliveryBoyId} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between gap-2">
                          <div>
                            <div className="font-bold text-[var(--erp-text)]">
                              {dm.deliveryBoyName} · <span className="text-[#13A89E]">{dm.dutyStatus}</span>
                            </div>
                            <div className="text-[11px] text-[var(--erp-muted)] font-mono">
                              Assigned: {dm.assignedCount} · Delivered: {dm.deliveredCount} · Pending: {dm.pendingCount}
                            </div>
                          </div>
                          <div className="text-right font-mono">
                            <span className="font-bold text-[var(--erp-text)]">{dm.closingStatus}</span>
                            <span className="block text-[11px] text-[var(--erp-muted)]">
                              Cash: ₹{Number(dm.cashCollected || 0).toLocaleString('en-IN')} / Handover: ₹{Number(dm.cashHandedOver || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUBVIEW 1: STAFF PERFORMANCE & DRILLDOWN */}
      {subView === 'MONITORING' && (
        <div className="mi-card p-5 space-y-3">
          <h3 className="font-bold text-[var(--erp-text)] text-sm">कर्मचारी-वार लाइव कार्यभार व प्रदर्शन (Real Database Metrics)</h3>
          <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
            <table className="w-full mi-table text-left text-xs">
              <thead>
                <tr>
                  <th className="p-3">कर्मचारी / रोल</th>
                  <th className="p-3">वर्तमान गतिविधि</th>
                  <th className="p-3 text-right">असाइंड</th>
                  <th className="p-3 text-right">पूर्ण</th>
                  <th className="p-3 text-right">लंबित (Pending)</th>
                  <th className="p-3 text-center">विवरण / प्रीव्यू</th>
                </tr>
              </thead>
              <tbody>
                {staffMetrics.map(({ user: u, assigned, completed, pending, secondaryStat }) => (
                  <tr key={u.id}>
                    <td className="p-3">
                      <div className="font-bold text-[var(--erp-text)]">{u.name}</div>
                      <div className="font-mono text-[11px] text-[var(--erp-muted)]">{u.role} · {u.employeeId || u.id}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-[var(--erp-text)]">{u.currentTaskLabel || secondaryStat}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {u.lastActivityAt ? `Last active: ${new Date(u.lastActivityAt).toLocaleString('en-IN')}` : secondaryStat}
                      </div>
                    </td>
                    <td className="p-3 text-right font-mono font-bold tabular-nums">{assigned}</td>
                    <td className="p-3 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{completed}</td>
                    <td className="p-3 text-right font-mono font-bold tabular-nums text-rose-600 dark:text-rose-400">{pending}</td>
                    <td className="p-3 text-center">
                      <div className="flex justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDrillUser(u)}
                          className="px-2.5 py-1 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] text-[var(--erp-text)] font-bold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>डिटेल</span>
                        </button>
                        {u.role !== 'SUPER_ADMIN' && (
                          <button
                            type="button"
                            onClick={() => switchRole(u.role, u.id)}
                            className="px-2.5 py-1 rounded-lg bg-[#142B3B] dark:bg-[#13A89E] text-white font-bold cursor-pointer"
                          >
                            Desk
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: PENDING WORK CONTROL CENTER & REASSIGNMENT */}
      {subView === 'PENDING_WORK' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleReassignSubmit} className="lg:col-span-5 mi-card p-5 space-y-3 text-xs">
            <h3 className="font-bold text-[var(--erp-text)] text-sm border-b border-[var(--erp-border)] pb-2 flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4 text-[#13A89E]" />
              <span>लंबित कार्य ट्रांसफर / री-असाइन करें (Reassign Work)</span>
            </h3>
            <div>
              <label className="block font-bold text-[var(--erp-muted)] mb-1">कहाँ से ट्रांसफर करें (From Employee - Optional)</label>
              <select
                value={reassignFromUserId}
                onChange={(e) => setReassignFromUserId(e.target.value)}
                className="mi-input w-full"
              >
                <option value="">सभी अनअसाइंड / चयनित टाइप आइटम्स</option>
                {staffList.map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[var(--erp-muted)] mb-1">किस कर्मचारी को सौंपें (To Employee) *</label>
              <select
                required
                value={reassignToUserId}
                onChange={(e) => setReassignToUserId(e.target.value)}
                className="mi-input w-full font-bold"
              >
                <option value="">नया कर्मचारी चुनें...</option>
                {staffList.filter((u) => u.status === 'ACTIVE').map((u) => (
                  <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[var(--erp-muted)] mb-1">कार्य प्रकार (Work Target)</label>
              <select
                value={reassignTargetType}
                onChange={(e) => setReassignTargetType(e.target.value as 'ORDERS' | 'SHOPS' | 'FOLLOWUPS' | 'COMPLAINTS' | 'ALL')}
                className="mi-input w-full font-semibold"
              >
                <option value="ORDERS">Active Pending Orders</option>
                <option value="SHOPS">Assigned Retail Shops</option>
                <option value="FOLLOWUPS">Pending Follow-ups</option>
                <option value="COMPLAINTS">Open Complaints</option>
                <option value="ALL">All Work Assigned to Source Employee</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder="री-असाइनमेंट का कारण (Audit Reason)..."
              value={reassignReason}
              onChange={(e) => setReassignReason(e.target.value)}
              className="mi-input w-full"
            />
            <button type="submit" className="mi-btn-primary w-full py-2.5 font-bold flex items-center justify-center gap-1.5">
              <Send className="w-4 h-4" />
              <span>कार्य री-असाइन करें</span>
            </button>
          </form>

          <div className="lg:col-span-7 mi-card p-5 space-y-3">
            <h3 className="font-bold text-[var(--erp-text)] text-sm flex items-center gap-2">
              <Clock className="w-4 h-4 text-rose-600" />
              <span>सबसे पुराने व विलंबित ऑर्डर (Oldest &amp; Delayed Pending Orders)</span>
            </h3>
            {pendingOrders.length === 0 ? (
              <p className="text-xs text-[var(--erp-muted)] py-8 text-center">कोई लंबित ऑर्डर नहीं है।</p>
            ) : (
              <div className="overflow-x-auto border border-[var(--erp-border)] rounded-xl">
                <table className="w-full mi-table text-left text-xs">
                  <thead>
                    <tr>
                      <th className="p-2.5">ऑर्डर / दुकान</th>
                      <th className="p-2.5">स्थिति</th>
                      <th className="p-2.5 text-right">विवरण</th>
                      <th className="p-2.5">बनाया गया</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...pendingOrders]
                      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                      .slice(0, 20)
                      .map((o) => {
                        const over24 = isOlderThanHours(o.createdAt, 24);
                        return (
                          <tr key={o.id} className={over24 ? 'bg-rose-500/10' : ''}>
                            <td className="p-2.5">
                              <div className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</div>
                              <div className="text-[11px] text-[var(--erp-muted)]">{o.retailerName}</div>
                            </td>
                            <td className="p-2.5 font-mono text-[11px] font-bold text-[#13A89E]">{o.status}</td>
                            <td className="p-2.5 text-right font-mono font-bold tabular-nums">
                              {o.orderMode === 'PHOTO' ? `${o.photoPages?.length || 1} Photo p.` : `${o.items.length} SKU`}
                            </td>
                            <td className="p-2.5 font-mono text-[11px] text-[var(--erp-muted)]">
                              {new Date(o.createdAt).toLocaleString('en-IN')}
                              {over24 && <span className="block text-rose-600 dark:text-rose-400 font-bold">&gt;24h Delayed</span>}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBVIEW 3: ATTENDANCE, LEAVES & DAY CLOSING */}
      {subView === 'ATTENDANCE' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form onSubmit={handleMarkAttendance} className="mi-card p-5 space-y-3 text-xs">
            <h3 className="font-bold text-[var(--erp-text)] text-sm border-b border-[var(--erp-border)] pb-2 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-600" />
              <span>दैनिक उपस्थिति दर्ज करें (Staff Attendance)</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">कर्मचारी चुनें</label>
                <select value={attUserId} onChange={(e) => setAttUserId(e.target.value)} className="mi-input w-full font-semibold">
                  {staffList.map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">स्थिति</label>
                <select value={attStatus} onChange={(e) => setAttStatus(e.target.value as AttendanceEntry['status'])} className="mi-input w-full font-bold">
                  <option value="PRESENT">PRESENT (उपस्थित)</option>
                  <option value="HALF_DAY">HALF DAY (आधा दिन)</option>
                  <option value="LEAVE">LEAVE (अवकाश)</option>
                  <option value="ABSENT">ABSENT (अनुपस्थित)</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">तिथि</label>
                <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className="mi-input w-full font-mono" />
              </div>
              <div>
                <label className="block font-bold text-[var(--erp-muted)] mb-1">टिप्पणी</label>
                <input type="text" value={attNote} onChange={(e) => setAttNote(e.target.value)} placeholder="Optional remark..." className="mi-input w-full" />
              </div>
            </div>
            <button type="submit" className="mi-btn-primary w-full py-2 font-bold">उपस्थिति सेव करें</button>

            <div className="pt-3 border-t border-[var(--erp-border)] space-y-1.5 max-h-56 overflow-y-auto">
              <div className="font-bold text-[var(--erp-text)]">हाल की उपस्थिति ({attendance.length})</div>
              {attendance.slice(0, 10).map((a) => (
                <div key={a.id} className="p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between">
                  <span className="font-semibold text-[var(--erp-text)]">{a.userName} ({a.role})</span>
                  <span className="font-mono text-[11px] font-bold text-[#13A89E]">{a.date} · {a.status}</span>
                </div>
              ))}
            </div>
          </form>

          <div className="space-y-5">
            <form onSubmit={handleCreateLeave} className="mi-card p-5 space-y-3 text-xs">
              <h3 className="font-bold text-[var(--erp-text)] text-sm border-b border-[var(--erp-border)] pb-2 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#13A89E]" />
                <span>अवकाश प्रबंधन (Leave Requests &amp; Approval)</span>
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-[var(--erp-muted)] mb-1">कर्मचारी</label>
                  <select value={leaveForm.userId} onChange={(e) => setLeaveForm((p) => ({ ...p, userId: e.target.value }))} className="mi-input w-full">
                    {staffList.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-muted)] mb-1">प्रकार</label>
                  <select value={leaveForm.leaveType} onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value as LeaveRequest['leaveType'] }))} className="mi-input w-full font-semibold">
                    <option value="CASUAL">Casual Leave</option>
                    <option value="SICK">Sick Leave</option>
                    <option value="EMERGENCY">Emergency Leave</option>
                    <option value="UNPAID">Unpaid Leave</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-muted)] mb-1">से (From)</label>
                  <input type="date" value={leaveForm.fromDate} onChange={(e) => setLeaveForm((p) => ({ ...p, fromDate: e.target.value }))} className="mi-input w-full font-mono" />
                </div>
                <div>
                  <label className="block font-bold text-[var(--erp-muted)] mb-1">तक (To)</label>
                  <input type="date" value={leaveForm.toDate} onChange={(e) => setLeaveForm((p) => ({ ...p, toDate: e.target.value }))} className="mi-input w-full font-mono" />
                </div>
              </div>
              <input type="text" required placeholder="अवकाश का कारण..." value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} className="mi-input w-full" />
              <button type="submit" className="mi-btn-primary w-full py-2 font-bold">अवकाश दर्ज करें</button>

              {leaveRequests.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-[var(--erp-border)] max-h-44 overflow-y-auto">
                  {leaveRequests.map((lv) => (
                    <div key={lv.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-[var(--erp-text)]">{lv.userName} · {lv.leaveType}</div>
                        <div className="font-mono text-[11px] text-[var(--erp-muted)]">{lv.fromDate} → {lv.toDate} · {lv.status}</div>
                      </div>
                      {lv.status === 'PENDING' && (
                        <div className="flex gap-1">
                          <button type="button" onClick={() => resolveLeaveRequest(lv.id, 'APPROVE')} className="px-2 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                            Approve
                          </button>
                          <button type="button" onClick={() => resolveLeaveRequest(lv.id, 'REJECT')} className="px-2 py-1 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)] font-bold cursor-pointer">
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </form>

            <div className="mi-card p-5 space-y-2 text-xs">
              <h3 className="font-bold text-[var(--erp-text)] text-sm">डे-क्लोजिंग सत्यापन (Salesman Day Closings · {dayClosings.length})</h3>
              {dayClosings.length === 0 ? (
                <p className="text-[var(--erp-muted)]">कोई डे-क्लोजिंग रिपोर्ट नहीं मिली।</p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {dayClosings.map((dc) => (
                    <div key={dc.id} className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-2">
                      <div>
                        <div className="font-bold text-[var(--erp-text)]">{dc.salesmanName} ({dc.date})</div>
                        <div className="font-mono text-[11px] text-[var(--erp-muted)]">
                          Orders: {dc.ordersCount} (₹{dc.totalOrderValue}) · Coll: ₹{dc.totalCollected}
                        </div>
                      </div>
                      {dc.status === 'SUBMITTED' ? (
                        <button type="button" onClick={() => verifyDayClosing(dc.id)} className="px-3 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">
                          Verify
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">VERIFIED</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* DRILLDOWN MODAL */}
      {drillUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden">
            <div className="bg-[#142B3B] px-6 py-4 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">कर्मचारी कार्य सारांश: {drillUser.name}</h3>
              <button type="button" onClick={() => setDrillUser(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 font-mono">
                <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <span className="font-sans text-[var(--erp-muted)] block">Role &amp; ID</span>
                  <strong className="text-[var(--erp-text)]">{drillUser.role} · {drillUser.employeeId || drillUser.id}</strong>
                </div>
                <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                  <span className="font-sans text-[var(--erp-muted)] block">Phone / Login</span>
                  <strong className="text-[var(--erp-text)]">{drillUser.phone} · {drillUser.username || '—'}</strong>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <div className="font-bold text-[var(--erp-text)] mb-1">हाल के संबंधित ऑर्डर:</div>
                {orders
                  .filter((o) => o.salesmanId === drillUser.id || o.packerId === drillUser.id || o.billerId === drillUser.id || o.deliveryBoyId === drillUser.id)
                  .slice(0, 6)
                  .map((o) => (
                    <div key={o.id} className="py-1 border-b border-[var(--erp-border)] flex justify-between font-mono text-[11px]">
                      <span>{o.orderNumber} · {o.retailerName}</span>
                      <span className="font-bold text-[#13A89E]">{o.status}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
