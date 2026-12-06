import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Clock,
  Download,
  Filter,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  Search,
  ShieldCheck,
  Store,
  Truck,
  UserCheck,
  Users,
  WifiOff,
  X,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GoogleMapLiveTracking } from '../admin/GoogleMapLiveTracking';
import type {
  DeliveryActivityType,
  EmployeeActivityLog,
  EmployeeActivityType,
  EmployeeLiveStatus,
  SalesmanActivityType,
} from '../../types';

const SALESMAN_STATUS_OPTIONS: Array<{ value: SalesmanActivityType; label: string }> = [
  { value: 'DUTY_STARTED', label: 'Duty Started' },
  { value: 'ON_THE_WAY', label: 'On the Way' },
  { value: 'REACHED_SHOP', label: 'Reached Shop' },
  { value: 'SHOP_VISIT_STARTED', label: 'Shop Visit Started' },
  { value: 'ORDER_CREATED', label: 'Order Created' },
  { value: 'ORDER_SUBMITTED', label: 'Order Submitted' },
  { value: 'PAYMENT_COLLECTED', label: 'Payment Collected' },
  { value: 'OUTSTANDING_COLLECTION', label: 'Outstanding Collection' },
  { value: 'SHOP_CLOSED', label: 'Shop Closed' },
  { value: 'CUSTOMER_NOT_AVAILABLE', label: 'Customer Not Available' },
  { value: 'VISIT_COMPLETED', label: 'Visit Completed' },
  { value: 'BREAK_STARTED', label: 'Break Started' },
  { value: 'DUTY_COMPLETED', label: 'Duty Completed' },
];

const DELIVERY_STATUS_OPTIONS: Array<{ value: DeliveryActivityType; label: string }> = [
  { value: 'DUTY_STARTED', label: 'Duty Started' },
  { value: 'ORDER_ASSIGNED', label: 'Order Assigned' },
  { value: 'DELIVERY_STARTED', label: 'Delivery Started' },
  { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { value: 'REACHED_SHOP', label: 'Reached Shop' },
  { value: 'OTP_VERIFICATION_PENDING', label: 'OTP Verification Pending' },
  { value: 'DELIVERY_COMPLETED', label: 'Delivery Completed' },
  { value: 'DELIVERY_FAILED', label: 'Delivery Failed' },
  { value: 'SHOP_CLOSED', label: 'Shop Closed' },
  { value: 'CUSTOMER_NOT_AVAILABLE', label: 'Customer Not Available' },
  { value: 'PAYMENT_COLLECTED', label: 'Payment Collected' },
  { value: 'CASH_ONLINE_COLLECTION', label: 'Cash/Online Collection' },
  { value: 'RETURN_TO_WAREHOUSE', label: 'Return to Warehouse' },
  { value: 'DUTY_COMPLETED', label: 'Duty Completed' },
];

const ALL_ACTIVITY_STATUSES: Array<{ value: EmployeeActivityType; label: string }> = Array.from(
  new Map<EmployeeActivityType, { value: EmployeeActivityType; label: string }>(
    [...SALESMAN_STATUS_OPTIONS, ...DELIVERY_STATUS_OPTIONS].map((s) => [s.value, s])
  ).values()
);

function getActivityBadgeStyle(type?: string): string {
  switch (type) {
    case 'DUTY_STARTED':
    case 'ON_THE_WAY':
    case 'OUT_FOR_DELIVERY':
    case 'DELIVERY_STARTED':
      return 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/30 dark:text-sky-300 dark:border-sky-800';
    case 'REACHED_SHOP':
    case 'SHOP_VISIT_STARTED':
    case 'ORDER_ASSIGNED':
      return 'bg-teal-50 text-teal-800 border-teal-200 dark:bg-teal-950/30 dark:text-teal-300 dark:border-teal-800';
    case 'ORDER_CREATED':
    case 'ORDER_SUBMITTED':
    case 'VISIT_COMPLETED':
    case 'DELIVERY_COMPLETED':
    case 'PAYMENT_COLLECTED':
    case 'OUTSTANDING_COLLECTION':
    case 'CASH_ONLINE_COLLECTION':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800';
    case 'OTP_VERIFICATION_PENDING':
    case 'BREAK_STARTED':
    case 'RETURN_TO_WAREHOUSE':
      return 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800';
    case 'DELIVERY_FAILED':
    case 'SHOP_CLOSED':
    case 'CUSTOMER_NOT_AVAILABLE':
      return 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800';
    default:
      return 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]';
  }
}

function formatTime(iso?: string): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const LiveTrackingAndActivityPanel: React.FC = () => {
  const {
    users,
    villages,
    beats,
    orders,
    retailers,
    shopVisits,
    employeeLiveLocations,
    employeeActivities,
    fetchLiveActivityDashboard,
    fetchEmployeeTrackingHistory,
  } = useApp();

  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [roleFilter, setRoleFilter] = useState<'ALL' | 'SALESMAN' | 'DELIVERY_BOY'>('ALL');
  const [employeeFilter, setEmployeeFilter] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [beatFilter, setBeatFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchText, setSearchText] = useState('');
  const [activeKpiFilter, setActiveKpiFilter] = useState<string>('ALL');
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'SALESMAN' | 'DELIVERY' | 'TIMELINE'>('OVERVIEW');

  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [serverDashboard, setServerDashboard] = useState<Awaited<ReturnType<typeof fetchLiveActivityDashboard>>>(null);
  const [inspectedEmp, setInspectedEmp] = useState<EmployeeLiveStatus | null>(null);
  const [inspectedRoute, setInspectedRoute] = useState<Awaited<ReturnType<typeof fetchEmployeeTrackingHistory>>>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setApiError(null);
    const data = await fetchLiveActivityDashboard({
      date: selectedDate,
      employeeId: employeeFilter || undefined,
      role: roleFilter === 'ALL' ? undefined : roleFilter,
      village: villageFilter || undefined,
      beat: beatFilter || undefined,
      status: statusFilter || undefined,
    });
    setLoading(false);
    if (data) {
      setServerDashboard(data);
    } else {
      setApiError('Unable to load latest live activity feed (check permissions or connectivity).');
    }
  }, [fetchLiveActivityDashboard, selectedDate, employeeFilter, roleFilter, villageFilter, beatFilter, statusFilter]);

  useEffect(() => {
    void loadDashboard();
    const id = window.setInterval(() => {
      void loadDashboard();
    }, 25000);
    return () => window.clearInterval(id);
  }, [loadDashboard]);

  const fieldStaff = useMemo(
    () => users.filter((u) => (u.role === 'SALESMAN' || u.role === 'DELIVERY_BOY') && !u.isDisabled),
    [users]
  );

  const liveEmployees = useMemo(
    () => serverDashboard?.employees || employeeLiveLocations || [],
    [serverDashboard?.employees, employeeLiveLocations]
  );

  const activities: EmployeeActivityLog[] = useMemo(() => {
    const raw = serverDashboard?.activities || employeeActivities || [];
    const q = searchText.trim().toLowerCase();
    return raw.filter((act) => {
      if (selectedDate && act.date !== selectedDate) return false;
      if (roleFilter !== 'ALL' && act.employeeRole !== roleFilter) return false;
      if (employeeFilter && act.employeeId !== employeeFilter) return false;
      if (villageFilter && !(act.village || '').toLowerCase().includes(villageFilter.toLowerCase())) return false;
      if (beatFilter && !(act.beatName || act.beatId || '').toLowerCase().includes(beatFilter.toLowerCase())) return false;
      if (statusFilter && act.activityType !== statusFilter) return false;
      if (q) {
        const hit =
          act.employeeName.toLowerCase().includes(q) ||
          (act.shopName || '').toLowerCase().includes(q) ||
          (act.village || '').toLowerCase().includes(q) ||
          (act.orderNumber || '').toLowerCase().includes(q) ||
          act.activityType.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [
    serverDashboard?.activities,
    employeeActivities,
    selectedDate,
    roleFilter,
    employeeFilter,
    villageFilter,
    beatFilter,
    statusFilter,
    searchText,
  ]);

  const kpis = useMemo(() => {
    if (serverDashboard?.kpis) return serverDashboard.kpis;
    const visitsToday = shopVisits.filter((v) => !selectedDate || v.visitDate === selectedDate);
    const deliveriesToday = orders.filter(
      (o) =>
        o.deliveryBoyId &&
        (!selectedDate || (o.deliveredAt || o.deliveryStartedAt || o.expectedDeliveryDate || o.createdAt).slice(0, 10) === selectedDate)
    );
    return {
      allEmployees: fieldStaff.length,
      activeSalesmen: liveEmployees.filter((e) => e.role === 'SALESMAN' && e.dutyStatus === 'ON').length,
      activeDeliveryBoys: liveEmployees.filter((e) => e.role === 'DELIVERY_BOY' && e.dutyStatus === 'ON').length,
      currentlyOnDuty: liveEmployees.filter((e) => e.dutyStatus === 'ON').length,
      currentlyOffline: liveEmployees.filter((e) => !e.isOnline).length,
      completedVisits: visitsToday.filter((v) => Boolean(v.endTime) || Boolean(v.result)).length,
      pendingVisits: retailers.filter((r) => r.status === 'APPROVED' && !visitsToday.some((v) => v.retailerId === r.id)).length,
      completedDeliveries: deliveriesToday.filter((o) => o.status === 'DELIVERED' || o.status === 'PARTIALLY_DELIVERED').length,
      pendingDeliveries: orders.filter((o) => ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)).length,
      failedDeliveries: deliveriesToday.filter((o) => o.status === 'FAILED_DELIVERY').length,
    };
  }, [serverDashboard?.kpis, fieldStaff.length, liveEmployees, shopVisits, orders, retailers, selectedDate]);

  const salesmanLiveRows = useMemo(() => {
    return liveEmployees
      .filter((emp) => emp.role === 'SALESMAN')
      .filter((emp) => !employeeFilter || emp.userId === employeeFilter)
      .map((emp) => {
        const empActs = activities.filter((a) => a.employeeId === emp.userId);
        const latestAct = empActs[0];
        const visits = shopVisits.filter((v) => v.salesmanId === emp.userId && (!selectedDate || v.visitDate === selectedDate));
        const latestVisit = visits[0];
        const salesmanOrders = orders.filter((o) => o.salesmanId === emp.userId && (!selectedDate || o.createdAt.slice(0, 10) === selectedDate));
        const collectedToday = empActs.reduce((sum, a) => sum + Number(a.collectionAmount || 0), 0);
        return {
          emp,
          latestAct,
          latestVisit,
          visitCount: visits.length,
          orderCount: salesmanOrders.length,
          orderValue: salesmanOrders.reduce((s, o) => s + o.totalAmount, 0),
          collectedToday,
        };
      });
  }, [liveEmployees, employeeFilter, activities, shopVisits, selectedDate, orders]);

  const deliveryLiveRows = useMemo(() => {
    return liveEmployees
      .filter((emp) => emp.role === 'DELIVERY_BOY')
      .filter((emp) => !employeeFilter || emp.userId === employeeFilter)
      .map((emp) => {
        const empActs = activities.filter((a) => a.employeeId === emp.userId);
        const latestAct = empActs[0];
        const assignedOrders = orders.filter(
          (o) =>
            o.deliveryBoyId === emp.userId &&
            (!selectedDate ||
              (o.deliveredAt || o.deliveryStartedAt || o.expectedDeliveryDate || o.createdAt).slice(0, 10) === selectedDate ||
              ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status))
        );
        const activeOrder = assignedOrders.find((o) => o.status === 'OUT_FOR_DELIVERY') || assignedOrders[0];
        const collectedAmount = empActs.reduce((sum, a) => sum + Number(a.collectionAmount || 0), 0);
        return {
          emp,
          latestAct,
          assignedOrders,
          activeOrder,
          collectedAmount,
        };
      });
  }, [liveEmployees, employeeFilter, activities, orders, selectedDate]);

  const handleInspectEmployee = async (emp: EmployeeLiveStatus) => {
    setInspectedEmp(emp);
    setInspectedRoute(null);
    const hist = await fetchEmployeeTrackingHistory(emp.userId, selectedDate);
    setInspectedRoute(hist);
  };

  const handleKpiClick = (kpiKey: string) => {
    setActiveKpiFilter(kpiKey);
    if (kpiKey === 'ACTIVE_SALESMEN' || kpiKey === 'COMPLETED_VISITS' || kpiKey === 'PENDING_VISITS') {
      setRoleFilter('SALESMAN');
      setActiveTab('SALESMAN');
    } else if (
      kpiKey === 'ACTIVE_DELIVERY' ||
      kpiKey === 'COMPLETED_DELIVERIES' ||
      kpiKey === 'PENDING_DELIVERIES' ||
      kpiKey === 'FAILED_DELIVERIES'
    ) {
      setRoleFilter('DELIVERY_BOY');
      setActiveTab('DELIVERY');
    } else {
      setRoleFilter('ALL');
    }
  };

  const handleExportActivityCsv = () => {
    const header = [
      'Timestamp',
      'Date',
      'Employee Name',
      'Employee ID',
      'Role',
      'Activity Status',
      'Shop Name',
      'Village',
      'Order Number',
      'Order Details',
      'Collection Amount',
      'Payment Mode',
      'GPS Location',
      'Remarks',
    ];
    const escapeCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = activities.map((a) => [
      formatTime(a.timestamp),
      a.date,
      a.employeeName,
      a.employeeCode || a.employeeId,
      a.employeeRole,
      a.activityType,
      a.shopName || a.retailerName || '',
      a.village || '',
      a.orderNumber || '',
      a.orderDetails || '',
      a.collectionAmount ?? '',
      a.paymentMode || '',
      a.lat && a.lng ? `${a.lat.toFixed(5)}, ${a.lng.toFixed(5)}` : a.address || '',
      a.remarks || '',
    ]);
    const csv = [header.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `monika-employee-activity-${selectedDate}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const kpiCards: Array<{ key: string; label: string; value: number; icon: React.ReactNode; tone: string }> = [
    { key: 'ALL', label: 'All Employees', value: kpis.allEmployees, icon: <Users className="w-4 h-4" />, tone: 'border-[var(--erp-border)] bg-[var(--erp-surface)]' },
    { key: 'ACTIVE_SALESMEN', label: 'Active Salesmen', value: kpis.activeSalesmen, icon: <UserCheck className="w-4 h-4 text-[#13A89E]" />, tone: 'border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30' },
    { key: 'ACTIVE_DELIVERY', label: 'Active Delivery Boys', value: kpis.activeDeliveryBoys, icon: <Truck className="w-4 h-4 text-amber-600" />, tone: 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30' },
    { key: 'ON_DUTY', label: 'Currently On Duty', value: kpis.currentlyOnDuty, icon: <Navigation className="w-4 h-4 text-emerald-600" />, tone: 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30' },
    { key: 'OFFLINE', label: 'Currently Offline', value: kpis.currentlyOffline, icon: <WifiOff className="w-4 h-4 text-slate-500" />, tone: 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]' },
    { key: 'COMPLETED_VISITS', label: 'Completed Visits', value: kpis.completedVisits, icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />, tone: 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20' },
    { key: 'PENDING_VISITS', label: 'Pending Visits', value: kpis.pendingVisits, icon: <Store className="w-4 h-4 text-sky-600" />, tone: 'border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/20' },
    { key: 'COMPLETED_DELIVERIES', label: 'Completed Deliveries', value: kpis.completedDeliveries, icon: <CheckCircle2 className="w-4 h-4 text-teal-600" />, tone: 'border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/20' },
    { key: 'PENDING_DELIVERIES', label: 'Pending Deliveries', value: kpis.pendingDeliveries, icon: <Clock className="w-4 h-4 text-amber-600" />, tone: 'border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20' },
    { key: 'FAILED_DELIVERIES', label: 'Failed Deliveries', value: kpis.failedDeliveries, icon: <AlertTriangle className="w-4 h-4 text-rose-600" />, tone: 'border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/25' },
  ];

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-black text-[var(--erp-text)] flex items-center gap-2">
              <Activity className="w-5 h-5 text-[#13A89E]" />
              <span>Live Tracking &amp; Employee Activity Control Centre</span>
            </h2>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              Salesman और Delivery Boy की वास्तविक GPS लोकेशन (Duty ON + Consent), वर्तमान कार्य और पूरा Activity Timeline।
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportActivityCsv}
              className="mi-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Daily Activity Report (CSV)</span>
            </button>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading}
              className="mi-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Refreshing...' : 'Refresh Activity'}</span>
            </button>
          </div>
        </div>

        {apiError && (
          <div className="p-3 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 font-semibold">
            {apiError}
          </div>
        )}

        {/* 10 Dashboard KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {kpiCards.map((k) => (
            <button
              key={k.key}
              type="button"
              onClick={() => handleKpiClick(k.key)}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${k.tone} ${
                activeKpiFilter === k.key ? 'ring-2 ring-[#13A89E]' : 'hover:border-[#13A89E]/50'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                <span>{k.label}</span>
                {k.icon}
              </div>
              <div className="text-xl font-black tabular-nums text-[var(--erp-text)] mt-1">{k.value}</div>
            </button>
          ))}
        </div>

        {/* Multi-Filters Bar */}
        <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div>
            <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">Date</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] font-mono"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">Employee Role</label>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as 'ALL' | 'SALESMAN' | 'DELIVERY_BOY')}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
            >
              <option value="ALL">All Field Roles</option>
              <option value="SALESMAN">Salesman Only</option>
              <option value="DELIVERY_BOY">Delivery Boy Only</option>
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">Employee Name</label>
            <select
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
            >
              <option value="">All Employees ({fieldStaff.length})</option>
              {fieldStaff.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role === 'SALESMAN' ? 'Salesman' : 'Delivery'})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">Village</label>
            <select
              value={villageFilter}
              onChange={(e) => setVillageFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
            >
              <option value="">All Villages</option>
              {villages.map((v) => (
                <option key={v.id} value={v.name}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">Beat</label>
            <select
              value={beatFilter}
              onChange={(e) => setBeatFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
            >
              <option value="">All Beats</option>
              {beats.map((b) => (
                <option key={b.id} value={b.name}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block mb-1">Activity Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)]"
            >
              <option value="">All Activity Statuses</option>
              {ALL_ACTIVITY_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Sub-view Switch Tabs + Search */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'OVERVIEW', label: 'Live GPS Map & Directory' },
                { id: 'SALESMAN', label: `Salesman Live Activity (${salesmanLiveRows.length})` },
                { id: 'DELIVERY', label: `Delivery Boy Live Activity (${deliveryLiveRows.length})` },
                { id: 'TIMELINE', label: `Chronological Timeline (${activities.length})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl font-bold transition cursor-pointer ${
                  activeTab === t.id
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)] hover:text-[var(--erp-text)]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--erp-muted)]" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Search shop, order, staff..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
            />
          </div>
        </div>
      </div>

      {/* Tab 1: Live Map */}
      {activeTab === 'OVERVIEW' && (
        <GoogleMapLiveTracking
          onSelectEmployee={(emp) => void handleInspectEmployee(emp)}
          externalSelectedEmployeeId={inspectedEmp?.userId || null}
        />
      )}

      {/* Tab 2: Salesman Live Activity Monitor */}
      {(activeTab === 'SALESMAN' || activeTab === 'OVERVIEW') && (
        <div className="mi-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-[var(--erp-text)] flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#13A89E]" />
              <span>Salesman Live Activity Monitor ({salesmanLiveRows.length})</span>
            </h3>
            <span className="text-[11px] text-[var(--erp-muted)]">
              Duty Started · On the Way · Reached Shop · Visit Started · Order Created/Submitted · Payment/Outstanding · Visit Completed
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--erp-border)] text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                  <th className="py-2 pr-3">Salesman</th>
                  <th className="py-2 px-3">Current Activity</th>
                  <th className="py-2 px-3">Shop &amp; Village</th>
                  <th className="py-2 px-3">Visit Time / Duration</th>
                  <th className="py-2 px-3">Orders &amp; Collection</th>
                  <th className="py-2 px-3">Current Location</th>
                  <th className="py-2 pl-3 text-right">Timeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--erp-border)]">
                {salesmanLiveRows.map(({ emp, latestAct, latestVisit, visitCount, orderCount, orderValue, collectedToday }) => (
                  <tr key={emp.userId} className="hover:bg-[var(--erp-surface-2)]/50">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-[var(--erp-text)]">{emp.userName}</div>
                      <div className="text-[10px] text-[var(--erp-muted)] font-mono">
                        {emp.employeeId || emp.userId} · {emp.phone}
                      </div>
                      <div className="mt-0.5 flex gap-1">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${emp.dutyStatus === 'ON' ? 'bg-teal-600 text-white' : 'bg-slate-200 text-slate-700'}`}>
                          Duty {emp.dutyStatus}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${emp.isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {emp.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${getActivityBadgeStyle(emp.currentActivity || latestAct?.activityType)}`}>
                        {(emp.currentActivity || latestAct?.activityType || (emp.dutyStatus === 'ON' ? 'DUTY_STARTED' : 'DUTY_COMPLETED')).replace(/_/g, ' ')}
                      </span>
                      <div className="text-[10px] text-[var(--erp-muted)] mt-0.5">
                        Last: {formatTime(emp.currentActivityAt || latestAct?.timestamp || emp.lastUpdatedAt)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-[var(--erp-text)]">
                        {latestAct?.shopName || emp.currentShopName || latestVisit?.retailerName || '—'}
                      </div>
                      <div className="text-[10px] text-[var(--erp-muted)]">
                        {latestAct?.village || latestVisit?.village || emp.assignedBeat || '—'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono text-[11px]">
                        {latestVisit?.startTime ? formatTime(latestVisit.startTime) : latestAct ? formatTime(latestAct.timestamp) : '—'}
                      </div>
                      <div className="text-[10px] text-[var(--erp-muted)]">
                        Visits Today: <strong>{visitCount}</strong>
                        {latestAct?.visitDurationSeconds ? ` · ${Math.round(latestAct.visitDurationSeconds / 60)} min` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-[var(--erp-text)]">
                        {orderCount} Orders (₹{orderValue.toLocaleString('en-IN')})
                      </div>
                      <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                        Collection: ₹{collectedToday.toLocaleString('en-IN')}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 max-w-[190px]">
                      {emp.lat && emp.lng ? (
                        <div className="truncate font-mono text-[10px]">
                          {emp.address || `${emp.lat.toFixed(4)}, ${emp.lng.toFixed(4)}`}
                        </div>
                      ) : (
                        <span className="text-[var(--erp-muted)]">No GPS ping</span>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleInspectEmployee(emp)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#142B3B] hover:bg-[#13A89E] text-white font-bold text-[11px] cursor-pointer"
                      >
                        View Timeline
                      </button>
                    </td>
                  </tr>
                ))}
                {salesmanLiveRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[var(--erp-muted)]">
                      कोई Salesman activity रिकॉर्ड नहीं मिली।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Delivery Boy Live Activity Monitor */}
      {(activeTab === 'DELIVERY' || activeTab === 'OVERVIEW') && (
        <div className="mi-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-black text-sm text-[var(--erp-text)] flex items-center gap-2">
              <Truck className="w-4 h-4 text-[#E5B86B]" />
              <span>Delivery Boy Live Activity Monitor ({deliveryLiveRows.length})</span>
            </h3>
            <span className="text-[11px] text-[var(--erp-muted)]">
              Order Assigned · Out for Delivery · Reached Shop · OTP Verification · Delivered / Failed · Collection · Return to Warehouse
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--erp-border)] text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                  <th className="py-2 pr-3">Delivery Boy</th>
                  <th className="py-2 px-3">Delivery Status</th>
                  <th className="py-2 px-3">Assigned Orders &amp; Shop</th>
                  <th className="py-2 px-3">Start / Completion Time</th>
                  <th className="py-2 px-3">OTP &amp; Collection Details</th>
                  <th className="py-2 px-3">Current GPS</th>
                  <th className="py-2 pl-3 text-right">Timeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--erp-border)]">
                {deliveryLiveRows.map(({ emp, latestAct, assignedOrders, activeOrder, collectedAmount }) => (
                  <tr key={emp.userId} className="hover:bg-[var(--erp-surface-2)]/50">
                    <td className="py-2.5 pr-3">
                      <div className="font-bold text-[var(--erp-text)]">{emp.userName}</div>
                      <div className="text-[10px] text-[var(--erp-muted)] font-mono">
                        {emp.employeeId || emp.userId} · {emp.phone}
                      </div>
                      <div className="mt-0.5 flex gap-1">
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${emp.dutyStatus === 'ON' ? 'bg-amber-500 text-slate-900' : 'bg-slate-200 text-slate-700'}`}>
                          Duty {emp.dutyStatus}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${emp.isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>
                          {emp.isOnline ? 'Online' : 'Offline'}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${getActivityBadgeStyle(emp.currentActivity || latestAct?.activityType)}`}>
                        {(emp.currentActivity || latestAct?.activityType || activeOrder?.status || 'IDLE').replace(/_/g, ' ')}
                      </span>
                      <div className="text-[10px] text-[var(--erp-muted)] mt-0.5">
                        Last: {formatTime(emp.currentActivityAt || latestAct?.timestamp || emp.lastUpdatedAt)}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-[var(--erp-text)]">
                        {assignedOrders.length} Assigned {activeOrder ? `· ${activeOrder.orderNumber}` : ''}
                      </div>
                      <div className="text-[10px] text-[var(--erp-muted)]">
                        {latestAct?.shopName || activeOrder?.retailerName || emp.currentShopName || '—'}
                        {activeOrder?.village ? ` (${activeOrder.village})` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px]">
                      <div>Start: {formatTime(activeOrder?.deliveryStartedAt || latestAct?.deliveryStartTime)}</div>
                      <div>Done: {formatTime(activeOrder?.deliveredAt || latestAct?.deliveryCompletionTime)}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>
                        OTP:{' '}
                        <strong className={activeOrder?.deliveryOtpVerified ? 'text-emerald-600' : 'text-amber-600'}>
                          {activeOrder?.deliveryOtpVerified ? 'Verified' : activeOrder ? 'Pending' : '—'}
                        </strong>
                      </div>
                      <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Collected: ₹{collectedAmount.toLocaleString('en-IN')}
                        {latestAct?.paymentMode ? ` (${latestAct.paymentMode})` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 max-w-[190px]">
                      {emp.lat && emp.lng ? (
                        <div className="truncate font-mono text-[10px]">
                          {emp.address || `${emp.lat.toFixed(4)}, ${emp.lng.toFixed(4)}`}
                        </div>
                      ) : (
                        <span className="text-[var(--erp-muted)]">No GPS ping</span>
                      )}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleInspectEmployee(emp)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#142B3B] hover:bg-[#13A89E] text-white font-bold text-[11px] cursor-pointer"
                      >
                        View Timeline
                      </button>
                    </td>
                  </tr>
                ))}
                {deliveryLiveRows.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-[var(--erp-muted)]">
                      कोई Delivery Boy activity रिकॉर्ड नहीं मिली।
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Chronological Employee Activity History */}
      {(activeTab === 'TIMELINE' || activeTab === 'OVERVIEW') && (
        <div className="mi-card p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-sm text-[var(--erp-text)] flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#13A89E]" />
              <span>Employee Chronological Activity History ({activities.length})</span>
            </h3>
            <span className="text-[11px] text-[var(--erp-muted)]">
              Timestamped automatic trail for {selectedDate}
            </span>
          </div>
          {activities.length === 0 ? (
            <div className="p-6 text-center text-[var(--erp-muted)] rounded-xl bg-[var(--erp-surface-2)]">
              चयनित फ़िल्टर के अनुसार कोई activity log दर्ज नहीं है।
            </div>
          ) : (
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-[var(--erp-surface)]">
                  <tr className="border-b border-[var(--erp-border)] text-[10px] font-bold uppercase text-[var(--erp-muted)]">
                    <th className="py-2 pr-3">Time</th>
                    <th className="py-2 px-3">Employee</th>
                    <th className="py-2 px-3">Activity Status</th>
                    <th className="py-2 px-3">Shop / Village</th>
                    <th className="py-2 px-3">Order / Collection</th>
                    <th className="py-2 px-3">Location &amp; Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--erp-border)]">
                  {activities.slice(0, 200).map((act) => (
                    <tr key={act.id} className="hover:bg-[var(--erp-surface-2)]/40">
                      <td className="py-2 pr-3 font-mono text-[10px] text-[var(--erp-muted)] whitespace-nowrap">
                        {formatTime(act.timestamp)}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-bold text-[var(--erp-text)]">{act.employeeName}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          {act.employeeRole.replace('_', ' ')} {act.employeeCode ? `· ${act.employeeCode}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${getActivityBadgeStyle(act.activityType)}`}>
                          {act.activityType.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-semibold text-[var(--erp-text)]">{act.shopName || act.retailerName || '—'}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">{act.village || act.beatName || '—'}</div>
                      </td>
                      <td className="py-2 px-3">
                        {act.orderNumber && <div className="font-mono font-bold">{act.orderNumber}</div>}
                        {act.orderDetails && <div className="text-[10px] text-[var(--erp-muted)]">{act.orderDetails}</div>}
                        {act.collectionAmount ? (
                          <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            ₹{act.collectionAmount.toLocaleString('en-IN')} {act.paymentMode || ''}
                          </div>
                        ) : null}
                      </td>
                      <td className="py-2 px-3 max-w-xs">
                        {act.lat && act.lng && (
                          <div className="font-mono text-[10px] text-[var(--erp-muted)]">
                            <MapPin className="w-3 h-3 inline mr-0.5 text-[#13A89E]" />
                            {act.address || `${act.lat.toFixed(4)}, ${act.lng.toFixed(4)}`}
                          </div>
                        )}
                        {act.remarks && <div className="text-[11px] text-[var(--erp-text)] truncate">{act.remarks}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Employee Full Detail + Timeline Drawer/Modal */}
      {inspectedEmp && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-[#0C1B26]/80 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto mi-card p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3 border-b border-[var(--erp-border)] pb-3">
              <div>
                <h3 className="text-base font-black text-[var(--erp-text)] flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-[#13A89E]" />
                  <span>{inspectedEmp.userName}</span>
                </h3>
                <div className="text-[11px] text-[var(--erp-muted)] font-mono mt-0.5">
                  ID: {inspectedEmp.employeeId || inspectedEmp.userId} · {inspectedEmp.role.replace('_', ' ')} ·{' '}
                  {inspectedEmp.phone}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedEmp(null)}
                className="p-1.5 rounded-lg border border-[var(--erp-border)] hover:bg-[var(--erp-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Duty Status</span>
                <strong className="text-sm">{inspectedEmp.dutyStatus}</strong>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Signal Status</span>
                <strong className="text-sm">{inspectedEmp.isOnline ? 'Online' : 'Offline / Last Known'}</strong>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Current Activity</span>
                <strong className="text-sm text-[#13A89E]">
                  {(inspectedEmp.currentActivity || 'IDLE').replace(/_/g, ' ')}
                </strong>
              </div>
              <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <span className="text-[10px] font-bold uppercase text-[var(--erp-muted)] block">Last GPS Ping</span>
                <strong className="text-[11px] font-mono">{formatTime(inspectedEmp.lastUpdatedAt)}</strong>
              </div>
            </div>

            {inspectedEmp.lat && inspectedEmp.lng && (
              <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold">Current / Last Known Location</div>
                  <div className="font-mono text-[11px] text-[var(--erp-muted)]">
                    {inspectedEmp.address || `${inspectedEmp.lat.toFixed(5)}, ${inspectedEmp.lng.toFixed(5)}`}
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-1 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                  {inspectedEmp.lat.toFixed(5)}, {inspectedEmp.lng.toFixed(5)}
                </span>
              </div>
            )}

            {/* Employee Specific Chronological Activity Timeline */}
            <div className="space-y-2">
              <h4 className="font-bold text-xs uppercase text-[var(--erp-muted)] flex items-center gap-1.5">
                <Route className="w-3.5 h-3.5 text-[#13A89E]" />
                <span>Activity Timeline for {selectedDate}</span>
              </h4>
              <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
                {activities
                  .filter((a) => a.employeeId === inspectedEmp.userId)
                  .map((act) => (
                    <div
                      key={act.id}
                      className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${getActivityBadgeStyle(act.activityType)}`}>
                            {act.activityType.replace(/_/g, ' ')}
                          </span>
                          {act.shopName && <strong className="text-[var(--erp-text)]">{act.shopName}</strong>}
                          {act.orderNumber && <span className="font-mono text-[11px] text-[#13A89E]">{act.orderNumber}</span>}
                        </div>
                        {act.remarks && <div className="text-[11px] text-[var(--erp-muted)]">{act.remarks}</div>}
                        {act.collectionAmount ? (
                          <div className="text-[11px] font-bold text-emerald-600">
                            Collection: ₹{act.collectionAmount.toLocaleString('en-IN')} ({act.paymentMode || 'CASH'})
                          </div>
                        ) : null}
                      </div>
                      <span className="font-mono text-[10px] text-[var(--erp-muted)] shrink-0">
                        {formatTime(act.timestamp)}
                      </span>
                    </div>
                  ))}
                {activities.filter((a) => a.employeeId === inspectedEmp.userId).length === 0 && (
                  <p className="text-[var(--erp-muted)] p-3 rounded-xl bg-[var(--erp-surface-2)]">
                    इस कर्मचारी के लिए {selectedDate} को कोई activity लॉग नहीं मिली।
                  </p>
                )}
              </div>
            </div>

            {inspectedRoute && (
              <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[11px]">
                <strong>Route GPS Summary ({inspectedRoute.date}):</strong> {inspectedRoute.pings.length} GPS pings ·{' '}
                {inspectedRoute.visitedRetailers.length} shops visited
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
