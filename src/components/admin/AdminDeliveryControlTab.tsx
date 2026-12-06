import React, { useMemo, useState } from 'react';
import {
  Truck,
  ShieldCheck,
  AlertTriangle,
  Download,
  CheckCircle2,
  KeyRound,
  PauseCircle,
  PlayCircle,
  Calendar,
  X,
  IndianRupee,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order } from '../../types';
import { DeliveryBoyManagementPanel } from '../common/DeliveryBoyManagementPanel';
import { DeliveryClosingMonitor } from '../common/DeliveryClosingMonitor';
import { OverriddenDeliveriesAndShortagePanel } from '../common/OverriddenDeliveriesAndShortagePanel';

type KpiFilter =
  | 'ALL'
  | 'BILL_PENDING'
  | 'PACK_PENDING'
  | 'DELIVERY_PENDING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED_TODAY'
  | 'PARTIAL'
  | 'FAILED'
  | 'REASSIGNED'
  | 'RESCHEDULE'
  | 'HOLD';

type SubView =
  | 'DISPATCH_CONTROL'
  | 'BOYS_AND_ASSIGN'
  | 'CLOSING_MONITOR'
  | 'OTP_SECURITY'
  | 'OVERRIDES_SHORTAGES'
  | 'DAY_CLOSINGS'
  | 'COLLECTIONS';

export const AdminDeliveryControlTab: React.FC = () => {
  const {
    orders,
    users,
    deliveryAssignmentHistory,
    deliveryOtpAttempts,
    emergencyDeliveryOverrides,
    deliveryDayClosings,
    deliveryCollectionEntries,
    assignDeliveryOrder,
    updateDeliveryControl,
    resolveDeliveryReschedule,
    updateDeliveryStep,
    verifyDeliveryDayClosing,
    reconcileDeliveryCollection,
  } = useApp();

  const [subView, setSubView] = useState<SubView>('DISPATCH_CONTROL');
  const [kpiFilter, setKpiFilter] = useState<KpiFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Action modal states
  const [reassignTarget, setReassignTarget] = useState<Order | null>(null);
  const [reassignBoyId, setReassignBoyId] = useState('');
  const [reassignDate, setReassignDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [reassignReason, setReassignReason] = useState('');

  const [controlTarget, setControlTarget] = useState<{
    order: Order;
    action: 'HOLD' | 'RELEASE_HOLD' | 'CANCEL_DELIVERY' | 'PRIORITY_CHANGE' | 'DATE_CHANGE' | 'ALLOW_PARTIAL';
  } | null>(null);
  const [controlReason, setControlReason] = useState('');
  const [controlPriority, setControlPriority] = useState<'URGENT' | 'NORMAL' | 'SCHEDULED'>('URGENT');
  const [controlDate, setControlDate] = useState(() => new Date().toISOString().split('T')[0]);

  const [exceptionTarget, setExceptionTarget] = useState<Order | null>(null);
  const [exceptionReason, setExceptionReason] = useState('');
  const [exceptionReceiver, setExceptionReceiver] = useState('');
  const [busyVoucherMap, setBusyVoucherMap] = useState<Record<string, string>>({});

  const notify = (text: string, type: 'ok' | 'err' = 'ok') => {
    setStatusBanner({ type, text });
    setTimeout(() => setStatusBanner(null), 4500);
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const deliveryBoys = useMemo(() => users.filter(u => u.role === 'DELIVERY_BOY'), [users]);
  const reassignedOrderIds = useMemo(
    () => new Set(deliveryAssignmentHistory.filter(h => h.action === 'REASSIGN').map(h => h.orderId)),
    [deliveryAssignmentHistory]
  );

  const counts = useMemo(() => {
    const billPending = orders.filter(o => !o.busyInvoiceNumber && o.status !== 'CANCELLED').length;
    const packPending = orders.filter(o => ['APPROVED', 'PENDING_PACKING', 'PACKING_IN_PROGRESS'].includes(o.status)).length;
    const deliveryPending = orders.filter(
      o => Boolean(o.busyInvoiceNumber) && ['PACKED', 'BILLED_DISPATCHED', 'DELIVERY_SCHEDULED'].includes(o.status)
    ).length;
    const outForDelivery = orders.filter(o => o.status === 'OUT_FOR_DELIVERY').length;
    const deliveredToday = orders.filter(
      o => o.status === 'DELIVERED' && (o.deliveredAt || o.createdAt).slice(0, 10) === todayStr
    ).length;
    const partial = orders.filter(o => o.status === 'PARTIALLY_DELIVERED').length;
    const failed = orders.filter(o => o.status === 'FAILED_DELIVERY').length;
    const reassigned = orders.filter(o => reassignedOrderIds.has(o.id)).length;
    const reschedule = orders.filter(o => o.rescheduleRequest?.status === 'PENDING').length;
    const onHold = orders.filter(o => Boolean(o.deliveryOnHold)).length;
    return {
      billPending,
      packPending,
      deliveryPending,
      outForDelivery,
      deliveredToday,
      partial,
      failed,
      reassigned,
      reschedule,
      onHold,
    };
  }, [orders, todayStr, reassignedOrderIds]);

  const filteredOrders = useMemo(() => {
    return orders.filter(o => {
      if (kpiFilter === 'BILL_PENDING' && (Boolean(o.busyInvoiceNumber) || o.status === 'CANCELLED')) return false;
      if (kpiFilter === 'PACK_PENDING' && !['APPROVED', 'PENDING_PACKING', 'PACKING_IN_PROGRESS'].includes(o.status)) return false;
      if (kpiFilter === 'DELIVERY_PENDING' && !(Boolean(o.busyInvoiceNumber) && ['PACKED', 'BILLED_DISPATCHED', 'DELIVERY_SCHEDULED'].includes(o.status))) return false;
      if (kpiFilter === 'OUT_FOR_DELIVERY' && o.status !== 'OUT_FOR_DELIVERY') return false;
      if (kpiFilter === 'DELIVERED_TODAY' && !(o.status === 'DELIVERED' && (o.deliveredAt || o.createdAt).slice(0, 10) === todayStr)) return false;
      if (kpiFilter === 'PARTIAL' && o.status !== 'PARTIALLY_DELIVERED') return false;
      if (kpiFilter === 'FAILED' && o.status !== 'FAILED_DELIVERY') return false;
      if (kpiFilter === 'REASSIGNED' && !reassignedOrderIds.has(o.id)) return false;
      if (kpiFilter === 'RESCHEDULE' && o.rescheduleRequest?.status !== 'PENDING') return false;
      if (kpiFilter === 'HOLD' && !o.deliveryOnHold) return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        return (
          o.orderNumber.toLowerCase().includes(q) ||
          o.retailerName.toLowerCase().includes(q) ||
          (o.busyInvoiceNumber || '').toLowerCase().includes(q) ||
          (o.deliveryBoyName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, kpiFilter, searchTerm, todayStr, reassignedOrderIds]);

  const handleExportCsv = () => {
    const header = [
      'OrderNumber',
      'BUSYInvoice',
      'ShopName',
      'Village',
      'Status',
      'DeliveryBoy',
      'ExpectedDate',
      'Priority',
      'OnHold',
      'Amount',
    ].join(',');
    const rows = filteredOrders.map(o =>
      [
        o.orderNumber,
        o.busyInvoiceNumber || '',
        `"${o.retailerName.replace(/"/g, '""')}"`,
        `"${o.village.replace(/"/g, '""')}"`,
        o.status,
        `"${(o.deliveryBoyName || 'Unassigned').replace(/"/g, '""')}"`,
        o.expectedDeliveryDate || '',
        o.deliveryPriority || 'NORMAL',
        o.deliveryOnHold ? 'YES' : 'NO',
        o.busyInvoiceAmount || o.totalAmount,
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `monika-delivery-control-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header & 10 Clickable KPIs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Truck className="w-5 h-5 text-indigo-700" />
              <span>केंद्रीय डिलीवरी नियंत्रण केंद्र (Central Delivery Control & OTP Audit)</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              सभी डिलीवरी बॉय कार्यभार, री-असाइनमेंट, होल्ड, री-शेड्यूल, एडमिन OTP अपवाद, डे क्लोजिंग व कलेक्शन मिलान
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-indigo-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV Export</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
          {[
            { key: 'BILL_PENDING' as const, label: 'Bill Pending', val: counts.billPending },
            { key: 'PACK_PENDING' as const, label: 'Pack Pending', val: counts.packPending },
            { key: 'DELIVERY_PENDING' as const, label: 'Delivery Pending', val: counts.deliveryPending },
            { key: 'OUT_FOR_DELIVERY' as const, label: 'Out For Deliv.', val: counts.outForDelivery },
            { key: 'DELIVERED_TODAY' as const, label: 'Delivered Today', val: counts.deliveredToday },
            { key: 'PARTIAL' as const, label: 'Partial Deliv.', val: counts.partial },
            { key: 'FAILED' as const, label: 'Failed Deliv.', val: counts.failed },
            { key: 'REASSIGNED' as const, label: 'Reassigned', val: counts.reassigned },
            { key: 'RESCHEDULE' as const, label: 'Reschedule', val: counts.reschedule },
            { key: 'HOLD' as const, label: 'On Hold', val: counts.onHold },
          ].map(k => (
            <button
              key={k.key}
              type="button"
              onClick={() => setKpiFilter(prev => (prev === k.key ? 'ALL' : k.key))}
              className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                kpiFilter === k.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 hover:bg-slate-100 text-slate-900 border-slate-200'
              }`}
            >
              <span className={`block text-[10px] truncate ${kpiFilter === k.key ? 'text-slate-300' : 'text-slate-500'}`}>
                {k.label}
              </span>
              <strong className="text-base font-black font-mono tabular-nums">{k.val}</strong>
            </button>
          ))}
        </div>

        {/* Sub-Navigation */}
        <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 font-bold">
          {[
            { id: 'DISPATCH_CONTROL' as const, label: `Dispatch & Exceptions (${filteredOrders.length})` },
            { id: 'BOYS_AND_ASSIGN' as const, label: `Delivery Boys & Bulk Assign (${deliveryBoys.length})` },
            { id: 'CLOSING_MONITOR' as const, label: `Daily Closing Monitor & Print (${deliveryDayClosings.length})` },
            { id: 'OTP_SECURITY' as const, label: `OTP Security & Attempts (${deliveryOtpAttempts.length})` },
            { id: 'OVERRIDES_SHORTAGES' as const, label: `OTP Overrides & 5-Stage Shortage (${emergencyDeliveryOverrides.length})` },
            { id: 'DAY_CLOSINGS' as const, label: `Legacy Day Closings (${deliveryDayClosings.length})` },
            { id: 'COLLECTIONS' as const, label: `Doorstep Collections (${deliveryCollectionEntries.length})` },
          ].map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubView(t.id)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0 ${
                subView === t.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
            statusBanner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusBanner.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {subView === 'BOYS_AND_ASSIGN' && <DeliveryBoyManagementPanel />}
      {subView === 'CLOSING_MONITOR' && <DeliveryClosingMonitor />}
      {subView === 'OVERRIDES_SHORTAGES' && <OverriddenDeliveriesAndShortagePanel isAdminOverride />}

      {/* Delivery Boy Workload Monitor */}
      {subView !== 'BOYS_AND_ASSIGN' && subView !== 'CLOSING_MONITOR' && subView !== 'OVERRIDES_SHORTAGES' && (
      <>
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="font-bold text-slate-900 mb-2.5">डिलीवरी बॉय कार्यभार व प्रदर्शन (Workload & Performance)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {deliveryBoys.map(db => {
            const assigned = orders.filter(o => o.deliveryBoyId === db.id);
            const active = assigned.filter(o => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;
            const delivered = assigned.filter(o => o.status === 'DELIVERED').length;
            const overloaded = active >= 8;
            return (
              <div key={db.id} className={`p-3 rounded-xl border ${overloaded ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-slate-50'}`}>
                <div className="flex justify-between items-center">
                  <span className="font-bold text-slate-900">{db.name}</span>
                  <span className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${overloaded ? 'bg-rose-100 text-rose-800' : 'bg-white border border-slate-200'}`}>
                    {active} active{overloaded ? ' (OVERLOAD)' : ''}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 font-mono mt-1">
                  Delivered: {delivered} · {db.employeeId || db.id}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* SUB-VIEW 1: DISPATCH CONTROL */}
      {subView === 'DISPATCH_CONTROL' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="text"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="आर्डर सं, BUSY बिल, दुकान या डिलीवरी बॉय खोजें..."
              className="px-3 py-1.5 rounded-xl border border-slate-300 w-full sm:w-80"
            />
            {kpiFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setKpiFilter('ALL')}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer"
              >
                Clear Filter ({kpiFilter})
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 font-bold border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">आर्डर / BUSY</th>
                  <th className="py-2.5 px-3">दुकान व गाँव</th>
                  <th className="py-2.5 px-3">डिलीवरी बॉय / तिथि</th>
                  <th className="py-2.5 px-3">स्थिति / होल्ड</th>
                  <th className="py-2.5 px-3 text-right">राशि (₹)</th>
                  <th className="py-2.5 px-3 text-center">एडमिन नियंत्रण</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map(o => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono">
                      <div className="font-bold text-slate-900">{o.orderNumber}</div>
                      <div className="text-[11px] text-indigo-700">{o.busyInvoiceNumber || 'No Bill'}</div>
                      {o.workflowMode === 'DIRECT_SELF_PACKING' && (
                        <span className="text-[10px] font-sans text-slate-500">Self-Packed</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{o.retailerName}</div>
                      <div className="text-[11px] text-slate-500">{o.village}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold">{o.deliveryBoyName || 'Unassigned'}</div>
                      <div className="font-mono text-[11px] text-slate-500">
                        Exp: {o.expectedDeliveryDate || '-'} · {o.deliveryPriority || 'NORMAL'}
                      </div>
                      {o.rescheduleRequest?.status === 'PENDING' && (
                        <div className="mt-1 flex items-center gap-1">
                          <span className="text-[10px] font-bold text-amber-800">Req: {o.rescheduleRequest.requestedDate}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await resolveDeliveryReschedule(o.id, 'APPROVE', 'Approved by Admin');
                              notify(r.success ? `${o.orderNumber} Reschedule Approved` : r.error || 'Error', r.success ? 'ok' : 'err');
                            }}
                            className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Approve
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-800">{o.status}</span>
                      {o.deliveryOnHold && (
                        <div className="text-[10px] font-bold text-rose-700 mt-0.5">HOLD: {o.deliveryHoldReason}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums">
                      ₹{(o.busyInvoiceAmount || o.totalAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="flex flex-wrap items-center justify-center gap-1">
                        {Boolean(o.busyInvoiceNumber && (o.packedAt || o.packingCompletedAt)) && !['DELIVERED', 'CANCELLED'].includes(o.status) && (
                          <button
                            type="button"
                            onClick={() => {
                              setReassignTarget(o);
                              setReassignBoyId(o.deliveryBoyId || deliveryBoys[0]?.id || 'u-delivery-1');
                              setReassignDate(o.expectedDeliveryDate || todayStr);
                              setReassignReason('');
                            }}
                            className="px-2 py-1 rounded bg-slate-900 text-white font-bold cursor-pointer whitespace-nowrap"
                          >
                            Assign/Reassign
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setControlTarget({ order: o, action: o.deliveryOnHold ? 'RELEASE_HOLD' : 'HOLD' });
                            setControlReason('');
                          }}
                          className="px-2 py-1 rounded bg-amber-100 text-amber-900 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                        >
                          {o.deliveryOnHold ? <PlayCircle className="w-3 h-3" /> : <PauseCircle className="w-3 h-3" />}
                          <span>{o.deliveryOnHold ? 'Release' : 'Hold'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setControlTarget({ order: o, action: 'PRIORITY_CHANGE' });
                            setControlPriority(o.deliveryPriority || 'URGENT');
                            setControlReason('');
                          }}
                          className="px-2 py-1 rounded bg-slate-100 text-slate-800 font-bold cursor-pointer"
                        >
                          Priority
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setControlTarget({ order: o, action: 'DATE_CHANGE' });
                            setControlDate(o.expectedDeliveryDate || todayStr);
                            setControlReason('');
                          }}
                          className="px-2 py-1 rounded bg-slate-100 text-slate-800 font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Calendar className="w-3 h-3" /> Date
                        </button>
                        {o.isPartiallyPacked && !o.allowPartialDeliveryAssignment && (
                          <button
                            type="button"
                            onClick={async () => {
                              const r = await updateDeliveryControl(o.id, { action: 'ALLOW_PARTIAL', reason: 'Admin allowed partial packing dispatch' });
                              notify(r.success ? `${o.orderNumber} Partial Delivery Enabled` : r.error || 'Error', r.success ? 'ok' : 'err');
                            }}
                            className="px-2 py-1 rounded bg-indigo-50 text-indigo-800 font-bold cursor-pointer"
                          >
                            Allow Partial
                          </button>
                        )}
                        {o.status === 'OUT_FOR_DELIVERY' && (
                          <button
                            type="button"
                            onClick={() => {
                              setExceptionTarget(o);
                              setExceptionReceiver(o.retailerName);
                              setExceptionReason('');
                            }}
                            className="px-2 py-1 rounded bg-rose-100 text-rose-800 font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <KeyRound className="w-3 h-3" /> OTP Exception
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

      {/* SUB-VIEW 2: OTP SECURITY AUDIT */}
      {subView === 'OTP_SECURITY' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-indigo-700" />
            <span>Delivery OTP Attempts & Admin Exception Report ({deliveryOtpAttempts.length})</span>
          </h3>
          {deliveryOtpAttempts.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">अभी कोई OTP सत्यापन प्रयास दर्ज नहीं है।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">आर्डर</th>
                    <th className="py-2 px-3">दुकान</th>
                    <th className="py-2 px-3">Attempt #</th>
                    <th className="py-2 px-3">Status / Channel</th>
                    <th className="py-2 px-3">Actor / Reason</th>
                    <th className="py-2 px-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deliveryOtpAttempts.map(a => (
                    <tr key={a.id}>
                      <td className="py-2 px-3 font-mono font-bold">{a.orderNumber}</td>
                      <td className="py-2 px-3">{a.retailerName} ({a.retailerPhone})</td>
                      <td className="py-2 px-3 font-mono">#{a.attemptNumber}</td>
                      <td className="py-2 px-3">
                        <span className={`font-bold ${a.status === 'VERIFIED' ? 'text-emerald-700' : a.status === 'FAILED_WRONG_OTP' || a.status === 'LOCKED' ? 'text-rose-700' : 'text-indigo-700'}`}>
                          {a.status}
                        </span>
                        {a.channel && <span className="text-[10px] text-slate-500 ml-1">({a.channel})</span>}
                      </td>
                      <td className="py-2 px-3 text-slate-700">{a.verifiedByName || a.requestedByName}{a.reason ? ` · ${a.reason}` : ''}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{new Date(a.timestamp).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 3: DELIVERY DAY CLOSINGS */}
      {subView === 'DAY_CLOSINGS' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 className="font-bold text-sm text-slate-900">डिलीवरी बॉय डे क्लोजिंग सत्यापन ({deliveryDayClosings.length})</h3>
          {deliveryDayClosings.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">अभी कोई डिलीवरी डे क्लोजिंग सबमिट नहीं हुई है।</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {deliveryDayClosings.map(dc => (
                <div key={dc.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex justify-between font-bold">
                    <span>{dc.deliveryBoyName} · {dc.date}</span>
                    <span className="font-mono text-indigo-700">{dc.status} ({dc.depositStatus || 'PENDING'})</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 font-mono text-[11px] bg-white p-2 rounded-lg border border-slate-200">
                    <div>Delivered: <strong>{dc.deliveredOrdersCount}</strong></div>
                    <div>Partial: <strong>{dc.partialOrdersCount}</strong></div>
                    <div>Failed: <strong>{dc.failedOrdersCount}</strong></div>
                    <div>Cash: <strong>₹{(dc.cashCollected || 0).toLocaleString('en-IN')}</strong></div>
                  </div>
                  {dc.notes && <p className="text-[11px] text-slate-600">{dc.notes}</p>}
                  {dc.status !== 'VERIFIED_BY_ADMIN' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await verifyDeliveryDayClosing(dc.id);
                        notify(r.success ? `${dc.deliveryBoyName} Day Closing Verified!` : r.error || 'Failed', r.success ? 'ok' : 'err');
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Verify Handover & Deposit
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-VIEW 4: COLLECTIONS */}
      {subView === 'COLLECTIONS' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
          <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-emerald-700" />
            <span>डिलीवरी कलेक्शन व BUSY वाउचर मिलान ({deliveryCollectionEntries.length})</span>
          </h3>
          {deliveryCollectionEntries.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">कोई डिलीवरी कलेक्शन एंट्री नहीं है।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-2 px-3">Order / BUSY</th>
                    <th className="py-2 px-3">Shop</th>
                    <th className="py-2 px-3">Delivery Boy</th>
                    <th className="py-2 px-3">Mode</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                    <th className="py-2 px-3 text-center">Reconcile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {deliveryCollectionEntries.map(dc => (
                    <tr key={dc.id}>
                      <td className="py-2 px-3 font-mono font-bold">{dc.orderNumber}</td>
                      <td className="py-2 px-3">{dc.retailerName}</td>
                      <td className="py-2 px-3">{dc.deliveryBoyName}</td>
                      <td className="py-2 px-3 font-mono">{dc.method} {dc.utrRef || ''}</td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">₹{dc.amountCollected.toLocaleString('en-IN')}</td>
                      <td className="py-2 px-3 text-center">
                        {dc.busyReconciled ? (
                          <span className="font-mono text-emerald-700 font-bold">{dc.busyVoucherRef || 'BUSY_OK'}</span>
                        ) : (
                          <div className="flex items-center justify-center gap-1">
                            <input
                              type="text"
                              placeholder="BUSY Ref #"
                              value={busyVoucherMap[dc.id] || ''}
                              onChange={e => setBusyVoucherMap(p => ({ ...p, [dc.id]: e.target.value }))}
                              className="w-24 px-2 py-1 rounded border border-slate-300 font-mono text-[11px]"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                const r = await reconcileDeliveryCollection(dc.id, busyVoucherMap[dc.id]);
                                notify(r.success ? `${dc.orderNumber} Reconciled` : r.error || 'Error', r.success ? 'ok' : 'err');
                              }}
                              className="px-2 py-1 rounded bg-slate-900 text-white font-bold cursor-pointer"
                            >
                              Reconcile
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      </>
      )}

      {/* MODAL: REASSIGN */}
      {reassignTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              const r = await assignDeliveryOrder(reassignTarget.id, {
                deliveryBoyId: reassignBoyId,
                expectedDeliveryDate: reassignDate,
                reason: reassignReason,
              });
              notify(r.success ? `${reassignTarget.orderNumber} Assigned!` : r.error || 'Failed', r.success ? 'ok' : 'err');
              setReassignTarget(null);
            }}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm">Assign / Reassign — {reassignTarget.orderNumber}</h3>
              <button type="button" onClick={() => setReassignTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <select value={reassignBoyId} onChange={e => setReassignBoyId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold">
              {deliveryBoys.map(db => (
                <option key={db.id} value={db.id}>{db.name} ({db.employeeId || db.id})</option>
              ))}
            </select>
            <input type="date" required value={reassignDate} onChange={e => setReassignDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            <input
              type="text"
              required={Boolean(reassignTarget.deliveryBoyId && reassignTarget.deliveryBoyId !== reassignBoyId)}
              value={reassignReason}
              onChange={e => setReassignReason(e.target.value)}
              placeholder="Reason for assign/reassignment *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReassignTarget(null)} className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-slate-900 text-white font-bold">Save</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: DELIVERY CONTROL (HOLD / PRIORITY / DATE) */}
      {controlTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              const r = await updateDeliveryControl(controlTarget.order.id, {
                action: controlTarget.action,
                reason: controlReason,
                priority: controlTarget.action === 'PRIORITY_CHANGE' ? controlPriority : undefined,
                expectedDeliveryDate: controlTarget.action === 'DATE_CHANGE' ? controlDate : undefined,
              });
              notify(r.success ? `${controlTarget.order.orderNumber} Updated` : r.error || 'Failed', r.success ? 'ok' : 'err');
              setControlTarget(null);
            }}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm">{controlTarget.action.replace(/_/g, ' ')} — {controlTarget.order.orderNumber}</h3>
              <button type="button" onClick={() => setControlTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            {controlTarget.action === 'PRIORITY_CHANGE' && (
              <select value={controlPriority} onChange={e => setControlPriority(e.target.value as 'URGENT' | 'NORMAL' | 'SCHEDULED')} className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold">
                <option value="URGENT">URGENT</option>
                <option value="NORMAL">NORMAL</option>
                <option value="SCHEDULED">SCHEDULED</option>
              </select>
            )}
            {controlTarget.action === 'DATE_CHANGE' && (
              <input type="date" required value={controlDate} onChange={e => setControlDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            )}
            <input type="text" required value={controlReason} onChange={e => setControlReason(e.target.value)} placeholder="Mandatory Admin Reason *" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setControlTarget(null)} className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-slate-900 text-white font-bold">Apply</button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: ADMIN OTP EXCEPTION OVERRIDE */}
      {exceptionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={async e => {
              e.preventDefault();
              await updateDeliveryStep(exceptionTarget.id, 'COMPLETE_DELIVERY', {
                receiverName: exceptionReceiver || exceptionTarget.retailerName,
                adminExceptionOtpBypass: true,
                exceptionReason: exceptionReason.trim(),
                notes: `Admin OTP Exception Override: ${exceptionReason.trim()}`,
              });
              notify(`${exceptionTarget.orderNumber} Admin OTP Exception से Delivered चिह्नित!`);
              setExceptionTarget(null);
            }}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-sm text-rose-800">Admin OTP Exception Override — {exceptionTarget.orderNumber}</h3>
              <button type="button" onClick={() => setExceptionTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-[11px] text-slate-600">
              केवल आपातकालीन स्थिति में (जैसे ग्राहक का फोन बंद/नेटवर्क न होने पर) Admin बिना OTP डिलीवरी पूर्ण कर सकता है। यह ऑडिट लॉग में दर्ज होगा।
            </p>
            <input type="text" required value={exceptionReceiver} onChange={e => setExceptionReceiver(e.target.value)} placeholder="Receiver Name *" className="w-full px-3 py-2 rounded-xl border border-slate-300" />
            <input type="text" required value={exceptionReason} onChange={e => setExceptionReason(e.target.value)} placeholder="Mandatory Exception Reason *" className="w-full px-3 py-2 rounded-xl border border-rose-300" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setExceptionTarget(null)} className="px-3 py-1.5 rounded-xl border border-slate-300 font-bold">Cancel</button>
              <button type="submit" className="px-4 py-1.5 rounded-xl bg-rose-700 text-white font-bold">Approve Exception & Deliver</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
