import React, { useMemo, useState, useEffect } from 'react';
import {
  LayoutDashboard,
  ShieldCheck,
  Receipt,
  Briefcase,
  BarChart3,
  Lock,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  UserPlus,
  KeyRound,
  UserCheck,
  UserX,
  MessageSquare,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ROLE_MENU_REGISTRY } from '../../utils/menuRegistry';
import { RoleSidebarLayout, type SidebarMenuNode } from '../layout/RoleSidebarLayout';
import { ExpenseWorkspace } from '../common/ExpenseWorkspace';
import { AdminMenuPermissionsTab } from './AdminMenuPermissionsTab';
import { AccountCenterPanel } from '../common/AccountCenterPanel';
import { ERP_VISUALS } from '../../utils/visualAssets';
import {
  SparkKpiCard,
  OrderTrendSvgChart,
  OrderStatusDonutChart,
  PhotoVsManualChart,
} from '../common/ErpCharts';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminRetailersTab } from './AdminRetailersTab';
import { AdminUsersDirectoryTab } from './AdminUsersDirectoryTab';
import { AdminWarehouseBranchTab } from './AdminWarehouseBranchTab';
import { AdminInventoryTab } from './AdminInventoryTab';
import { AdminPurchaseTab } from './AdminPurchaseTab';
import { AdminBillingFinanceTab } from './AdminBillingFinanceTab';
import { AdminPayrollTab } from './AdminPayrollTab';
import { AdminAttendanceTab } from './AdminAttendanceTab';
import { AdminLeaveHolidayTab } from './AdminLeaveHolidayTab';
import { AdminFrontPageCmsTab } from './AdminFrontPageCmsTab';
import { AdminReportsTab } from './AdminReportsTab';
import { AdminGranularPermissionsTab } from './AdminGranularPermissionsTab';
import { AdminSystemSecurityTab } from './AdminSystemSecurityTab';
import { AdminAuditHistoryTab } from './AdminAuditHistoryTab';
import { AdminGlobalSettingsTab } from './AdminGlobalSettingsTab';
import { AdminSalesmanManagementTab } from './AdminSalesmanManagementTab';
import { AdminNotificationsControlTab } from './AdminNotificationsControlTab';
import { AdminProductsTab } from './AdminProductsTab';
import { AdminProductVisibilityTab } from './AdminProductVisibilityTab';
import { AdminBankingUpiTab } from './AdminBankingUpiTab';
import { AdminCataloguePdfTab } from './AdminCataloguePdfTab';
import { AdminApprovalsTab } from './AdminApprovalsTab';
import { InvoiceViewModal } from '../common/InvoiceViewModal';
import { PaymentControlCentre } from '../common/PaymentControlCentre';
import { EmployeeKycVerificationPanel } from './EmployeeKycVerificationPanel';
import { StockInwardPanel } from '../common/StockInwardPanel';
import { ProfitAndLossPanel } from './ProfitAndLossPanel';
import { BillerDayBookPanel } from '../biller/BillerDayBookPanel';
import { EmployeeCashHandoverCentre } from '../biller/EmployeeCashHandoverCentre';
import { DailyOfficeClosingPanel } from '../biller/DailyOfficeClosingPanel';
import { ReportHistoryPanel } from '../common/ReportHistoryPanel';
import { TeamChatModule } from '../chat/TeamChatModule';
import { DailyPackingReportPanel } from '../packing/DailyPackingReportPanel';
import type { Order } from '../../types';

type DatePreset = 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_YEAR' | 'CUSTOM' | 'ALL';

export const SuperAdminDashboard: React.FC = () => {
  const {
    currentUser,
    orders,
    payments,
    products,
    retailers,
    users,
    branches,
    warehouses,
    payrollRecords,
    returns,
    staffExpenses,
    creditDebitNotes,
    attendance,
    systemAlerts,
    dbHealth,
    auditLogs,
    securityPolicy,
    integrationSettings,
    updateIntegrationSettings,
    createAdminUser,
    updateAdminUser,
    switchRole,
    language,
    chatUnreadCount,
  } = useApp();
  const isHindi = language === 'hi';

  const [activeMenu, setActiveMenu] = useState<string>('SA_DASHBOARD');
  const [activeSub, setActiveSub] = useState<string>('SA_DASH_OVERVIEW');
  const [reportInitialKey, setReportInitialKey] = useState<string>('SALES_REGISTER');
  const [opsSubView, setOpsSubView] = useState<'ORDERS' | 'PRODUCTS' | 'VISIBILITY' | 'BANKING' | 'PAYMENT_CONTROL' | 'APPROVALS' | 'SHOPKEEPERS' | 'EMPLOYEES' | 'EMP_KYC' | 'SALESMEN' | 'INVENTORY' | 'STOCK_INWARD' | 'DAY_BOOK' | 'CASH_HANDOVERS' | 'OFFICE_CLOSING' | 'BRANCHES' | 'PURCHASE' | 'FINANCE' | 'PAYROLL' | 'ATTENDANCE' | 'LEAVES'>('ORDERS');
  const [saReportView, setSaReportView] = useState<'BI_MASTER' | 'PROFIT_LOSS' | 'DAILY_PACKING' | 'REPORT_HISTORY'>('BI_MASTER');
  const [sysSubView, setSysSubView] = useState<'BACKUP' | 'AUDIT' | 'INTEGRATIONS' | 'CMS' | 'CATALOGUES' | 'NOTICES' | 'SETTINGS' | 'ACCOUNT'>('BACKUP');
  const [permSubView, setPermSubView] = useState<'MENUS' | 'GRANULAR'>('MENUS');
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [trendDays, setTrendDays] = useState<7 | 14 | 30>(7);

  // Admin Account Creation & Management state
  const [newAdminForm, setNewAdminForm] = useState({ name: '', phone: '', email: '', username: '', password: '', designation: 'Operations Admin', salary: '35000' });
  const [adminMgmtMsg, setAdminMgmtMsg] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Analytics Date Range Filter
  const [datePreset, setDatePreset] = useState<DatePreset>('ALL');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');

  // Integration Settings Form
  const [intForm, setIntForm] = useState({
    busyIntegrationMode: integrationSettings?.busyIntegrationMode || 'MANUAL_CSV_AND_PDF',
    busyCompanyCode: integrationSettings?.busyCompanyCode || 'MONIKA-SOJAT-2026',
    busyApiEndpoint: integrationSettings?.busyApiEndpoint || '',
    whatsappRelayMode: integrationSettings?.whatsappRelayMode || 'DEEP_LINK',
    smsGatewayMode: integrationSettings?.smsGatewayMode || 'LOCAL_LOG',
  });
  const [intFeedback, setIntFeedback] = useState<string | null>(null);

  useEffect(() => {
    const onGlobalNav = (ev: Event) => {
      const detail = (ev as CustomEvent<{ targetTab?: string }>).detail;
      if (!detail?.targetTab) return;
      const t = detail.targetTab;
      if (t === 'expenses') {
        setActiveMenu('SA_EXPENSES');
        setActiveSub('SA_EXP_ALL');
      } else if (t === 'orders') {
        setActiveMenu('SA_OPERATIONS');
        setActiveSub('SA_OPS_ORDERS');
        setOpsSubView('ORDERS');
      } else if (t === 'retailers') {
        setActiveMenu('SA_OPERATIONS');
        setActiveSub('SA_OPS_ORDERS');
        setOpsSubView('SHOPKEEPERS');
      } else if (t === 'users' || t === 'salesmen') {
        setActiveMenu('SA_OPERATIONS');
        setActiveSub('SA_OPS_ORDERS');
        setOpsSubView(t === 'salesmen' ? 'SALESMEN' : 'EMPLOYEES');
      } else if (t === 'inventory') {
        setActiveMenu('SA_OPERATIONS');
        setActiveSub('SA_OPS_FINANCE');
        setOpsSubView('INVENTORY');
      } else if (t === 'finance') {
        setActiveMenu('SA_OPERATIONS');
        setActiveSub('SA_OPS_FINANCE');
        setOpsSubView('FINANCE');
      } else if (t === 'purchases') {
        setActiveMenu('SA_OPERATIONS');
        setActiveSub('SA_OPS_FINANCE');
        setOpsSubView('PURCHASE');
      } else if (t === 'leaves') {
        setActiveMenu('SA_OPERATIONS');
        setActiveSub('SA_OPS_FINANCE');
        setOpsSubView('LEAVES');
      }
    };
    window.addEventListener('erp:navigate', onGlobalNav);
    return () => window.removeEventListener('erp:navigate', onGlobalNav);
  }, []);

  const dateRange = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    if (datePreset === 'TODAY') return { from: todayStr, to: todayStr };
    if (datePreset === 'YESTERDAY') {
      const d = new Date(now);
      d.setDate(d.getDate() - 1);
      const y = d.toISOString().slice(0, 10);
      return { from: y, to: y };
    }
    if (datePreset === 'THIS_WEEK') {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      return { from: d.toISOString().slice(0, 10), to: todayStr };
    }
    if (datePreset === 'THIS_MONTH') return { from: `${todayStr.slice(0, 7)}-01`, to: todayStr };
    if (datePreset === 'LAST_MONTH') {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { from: d.toISOString().slice(0, 10), to: end.toISOString().slice(0, 10) };
    }
    if (datePreset === 'THIS_YEAR') return { from: `${now.getFullYear()}-01-01`, to: todayStr };
    if (datePreset === 'CUSTOM') return { from: customFrom, to: customTo };
    return { from: '', to: '' };
  }, [datePreset, customFrom, customTo]);

  const inRange = (iso?: string) => {
    if (!iso) return true;
    const d = iso.slice(0, 10);
    if (dateRange.from && d < dateRange.from) return false;
    if (dateRange.to && d > dateRange.to) return false;
    return true;
  };

  const metrics = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const month = new Date().toISOString().slice(0, 7);
    const activeOrders = orders.filter((o) => o.status !== 'CANCELLED' && inRange(o.createdAt));
    const totalSales = activeOrders.reduce((s, o) => s + o.totalAmount, 0);
    const todaySales = orders.filter((o) => o.status !== 'CANCELLED' && o.createdAt.startsWith(today)).reduce((s, o) => s + o.totalAmount, 0);
    const monthlySales = orders.filter((o) => o.status !== 'CANCELLED' && o.createdAt.startsWith(month)).reduce((s, o) => s + o.totalAmount, 0);
    const totalOutstanding = retailers.reduce((s, r) => s + (r.currentDue || 0), 0);
    const verifiedCollection = payments.filter((p) => p.status === 'VERIFIED' && inRange(p.timestamp)).reduce((s, p) => s + p.amount, 0);
    const totalStockValue = products.reduce((s, p) => s + (p.stockCases || 0) * (p.casePack || 1) * (p.purchaseRate || p.ratePerUnit || 0), 0);
    const monthlyPayroll = payrollRecords.reduce((s, r) => s + r.netPayable, 0);

    let cogs = 0;
    let missingRateItems = 0;
    activeOrders.forEach((o) =>
      o.items.forEach((it) => {
        const prod = products.find((p) => p.id === it.productId);
        if (prod?.purchaseRate && prod.purchaseRate > 0) cogs += (it.packedQuantity ?? it.quantity) * prod.purchaseRate;
        else missingRateItems += 1;
      })
    );
    const approvedReturns = returns.filter((r) => (r.status === 'APPROVED' || r.status === 'CREDIT_NOTE_COMPLETED') && inRange(r.timestamp)).reduce((s, r) => s + (r.creditAmount || 0), 0);
    const approvedExp = staffExpenses.filter((e) => ['APPROVED', 'PARTIALLY_APPROVED', 'PAID', 'CLOSED'].includes(e.status) && inRange(e.date)).reduce((s, e) => s + (e.approvedAmount ?? e.amount), 0);
    const appliedCredits = creditDebitNotes.filter((n) => n.type === 'CREDIT_NOTE' && n.status === 'APPLIED' && inRange(n.createdAt)).reduce((s, n) => s + n.amount, 0);
    const netProfit = totalSales - cogs - approvedReturns - approvedExp - appliedCredits - monthlyPayroll;

    const pendingAdminExp = staffExpenses.filter((e) => (e.status === 'PENDING' || e.status === 'PENDING_APPROVAL') && e.role === 'ADMIN').length;
    const pendingAllExp = staffExpenses.filter((e) => e.status === 'PENDING' || e.status === 'PENDING_APPROVAL').length;

    return {
      totalSales,
      todaySales,
      monthlySales,
      totalOutstanding,
      verifiedCollection,
      totalStockValue,
      monthlyPayroll,
      netProfit,
      missingRateItems,
      activeOrdersCount: activeOrders.length,
      pendingApprovalsCount: orders.filter((o) => o.status === 'PENDING_APPROVAL').length + retailers.filter((r) => r.status === 'PENDING_APPROVAL').length,
      activeStaffCount: users.filter((u) => u.role !== 'RETAILER' && u.status === 'ACTIVE').length,
      todayPresentCount: attendance.filter((a) => a.date === today && (a.status === 'PRESENT' || a.status === 'LATE')).length,
      openAlertsCount: systemAlerts.filter((a) => a.status === 'OPEN').length,
      pendingAdminExp,
      pendingAllExp,
    };
  }, [orders, retailers, payments, products, payrollRecords, returns, staffExpenses, creditDebitNotes, users, attendance, systemAlerts, dateRange]);

  const biCharts = useMemo(() => {
    const validOrders = orders.filter((o) => o.status !== 'CANCELLED' && inRange(o.createdAt));
    const coMap: Record<string, number> = {};
    validOrders.forEach((o) =>
      o.items.forEach((it) => {
        const co = it.company || products.find((p) => p.id === it.productId)?.company || 'Monika Industries';
        coMap[co] = (coMap[co] || 0) + it.total;
      })
    );
    const prodMap: Record<string, number> = {};
    validOrders.forEach((o) => o.items.forEach((it) => { prodMap[it.productName] = (prodMap[it.productName] || 0) + it.total; }));
    const villageMap: Record<string, number> = {};
    validOrders.forEach((o) => { villageMap[o.village] = (villageMap[o.village] || 0) + o.totalAmount; });
    const smMap: Record<string, number> = {};
    validOrders.forEach((o) => { smMap[o.salesmanName] = (smMap[o.salesmanName] || 0) + o.totalAmount; });
    const statusMap: Record<string, number> = {};
    orders.filter((o) => inRange(o.createdAt)).forEach((o) => { statusMap[o.status] = (statusMap[o.status] || 0) + 1; });
    const payModeMap: Record<string, number> = {};
    payments.filter((p) => p.status === 'VERIFIED' && inRange(p.timestamp)).forEach((p) => { payModeMap[p.mode] = (payModeMap[p.mode] || 0) + p.amount; });
    const dueRetailers = [...retailers].sort((a, b) => b.currentDue - a.currentDue).slice(0, 6).map((r) => [r.shopName, r.currentDue] as [string, number]);
    const dayMap: Record<string, number> = {};
    validOrders.forEach((o) => { const d = o.createdAt.slice(0, 10); dayMap[d] = (dayMap[d] || 0) + o.totalAmount; });
    const stockCatMap: Record<string, number> = {};
    products.forEach((p) => { stockCatMap[p.category] = (stockCatMap[p.category] || 0) + (p.stockCases || 0); });
    return {
      companyWise: Object.entries(coMap).sort((a, b) => b[1] - a[1]).slice(0, 6),
      productWise: Object.entries(prodMap).sort((a, b) => b[1] - a[1]).slice(0, 6),
      villageWise: Object.entries(villageMap).sort((a, b) => b[1] - a[1]).slice(0, 6),
      salesmanWise: Object.entries(smMap).sort((a, b) => b[1] - a[1]).slice(0, 5),
      orderStatusDist: Object.entries(statusMap).slice(0, 6),
      paymentModes: Object.entries(payModeMap),
      dueRetailers,
      dailyTrend: Object.entries(dayMap).sort((a, b) => a[0].localeCompare(b[0])).slice(-7),
      stockByCat: Object.entries(stockCatMap),
    };
  }, [orders, products, payments, retailers, dateRange]);

  const sidebarMenus: SidebarMenuNode[] = useMemo(() => {
    const iconMap: Record<string, React.ReactNode> = {
      SA_DASHBOARD: <LayoutDashboard className="w-4 h-4" />,
      SA_ADMIN_GOV: <ShieldCheck className="w-4 h-4" />,
      SA_EXPENSES: <Receipt className="w-4 h-4" />,
      SA_OPERATIONS: <Briefcase className="w-4 h-4" />,
      SA_REPORTS: <BarChart3 className="w-4 h-4" />,
      SA_TEAM_CHAT: <MessageSquare className="w-4 h-4" />,
      SA_SYSTEM: <Lock className="w-4 h-4" />,
    };
    return ROLE_MENU_REGISTRY.SUPER_ADMIN.map((m) => ({
      ...m,
      icon: iconMap[m.key],
      badgeCount:
        m.key === 'SA_EXPENSES'
          ? metrics.pendingAllExp
          : m.key === 'SA_OPERATIONS'
          ? metrics.pendingApprovalsCount
          : m.key === 'SA_TEAM_CHAT'
          ? chatUnreadCount || undefined
          : m.key === 'SA_SYSTEM'
          ? metrics.openAlertsCount
          : undefined,
    }));
  }, [metrics.pendingAllExp, metrics.pendingApprovalsCount, metrics.openAlertsCount, chatUnreadCount]);

  const adminUsers = useMemo(() => users.filter((u) => u.role === 'ADMIN'), [users]);
  const adminActivityLogs = useMemo(() => auditLogs.filter((l) => l.actorRole === 'ADMIN').slice(0, 40), [auditLogs]);

  const openReport = (reportKey: string) => {
    setReportInitialKey(reportKey);
    setActiveMenu('SA_REPORTS');
    setActiveSub('SA_REP_ALL');
  };

  const renderBarChartCard = (title: string, subtitle: string, entries: [string, number][], reportKey: string, isCurrency = true) => {
    const maxVal = Math.max(1, ...entries.map((e) => e[1]));
    return (
      <button
        type="button"
        onClick={() => openReport(reportKey)}
        className="text-left mi-card mi-card-interactive p-4 cursor-pointer group"
      >
        <div className="flex items-start justify-between gap-2 mb-3">
          <div>
            <h4 className="text-xs font-bold text-[var(--erp-text)]">{title}</h4>
            <p className="text-[11px] text-[var(--erp-muted)]">{subtitle}</p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-[#13A89E] shrink-0" />
        </div>
        {entries.length === 0 ? (
          <p className="text-[11px] text-[var(--erp-muted)] py-6 text-center">No records in selected filter.</p>
        ) : (
          <div className="space-y-2">
            {entries.map(([lbl, val]) => (
              <div key={lbl} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--erp-text)] truncate max-w-[170px]">{lbl}</span>
                  <span className="font-mono font-bold tabular-nums text-[var(--erp-text)]">
                    {isCurrency ? `₹${Math.round(val).toLocaleString('en-IN')}` : val}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--erp-surface-2)] overflow-hidden">
                  <div className="h-full rounded-full bg-[#13A89E]" style={{ width: `${Math.max(4, Math.round((val / maxVal) * 100))}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </button>
    );
  };

  return (
    <RoleSidebarLayout
      roleTitle="Super Admin Control Center"
      roleTitleHi="सुपर एडमिन नियंत्रण केंद्र"
      menus={sidebarMenus}
      activeMenuKey={activeMenu}
      activeSubmenuKey={activeSub}
      onSelect={(menuKey, subKey) => {
        setActiveMenu(menuKey);
        setActiveSub(subKey);
      }}
      headerActions={
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['ADMIN', 'BILLER', 'SALESMAN', 'PACKER', 'DELIVERY_BOY', 'RETAILER'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => switchRole(r)}
              className="px-2.5 py-1.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-[11px] font-semibold hover:border-[#13A89E] hover:text-[#13A89E] whitespace-nowrap cursor-pointer transition"
            >
              {r.replace('_', ' ')}
            </button>
          ))}
        </div>
      }
    >
      <div className="space-y-6 mi-animate-in">
        {activeMenu === 'SA_DASHBOARD' && (
          <>
            <div className="relative overflow-hidden rounded-2xl border border-[#203F52] bg-[#142B3B] text-white shadow-sm">
              <img src={ERP_VISUALS.warehouseHero} alt="Monika Industries" className="absolute inset-0 w-full h-full object-cover opacity-20" />
              <div className="relative z-10 p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-[#142B3B]/95 via-[#142B3B]/85 to-[#203F52]/65">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#E5B86B]">MONIKA INDUSTRIES · SOJAT CITY, RAJASTHAN</p>
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight mt-1 text-white">
                    {isHindi ? 'सुपर एडमिन कंट्रोल सेंटर' : 'Executive Business & System Command Center'}
                  </h1>
                  <p className="text-xs text-[#C8D8E2] mt-1 max-w-2xl">
                    Unified enterprise governance across Admin accounts, expense hierarchy, global menus, BUSY Enterprises 21 sync &amp; payroll.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMenu('SA_EXPENSES');
                      setActiveSub('SA_EXP_ALL');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#E5B86B] hover:opacity-90 text-[#142B3B] text-xs font-bold whitespace-nowrap cursor-pointer transition"
                  >
                    Admin &amp; Staff Expenses ({metrics.pendingAllExp})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveMenu('SA_SYSTEM');
                      setSysSubView('BACKUP');
                    }}
                    className="px-4 py-2 rounded-xl bg-[#203F52] border border-white/15 text-white text-xs font-semibold whitespace-nowrap cursor-pointer hover:bg-[#13A89E] transition"
                  >
                    SQLite: {dbHealth?.integrityCheck || 'OK'}
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <SparkKpiCard
                tone="navy"
                title="Total Business Sales"
                value={`₹${Math.round(metrics.totalSales).toLocaleString('en-IN')}`}
                subtitle={`${metrics.activeOrdersCount} active orders`}
                onClick={() => { setActiveMenu('SA_OPERATIONS'); setActiveSub('SA_OPS_ORDERS'); setOpsSubView('ORDERS'); }}
              />
              <SparkKpiCard
                tone="teal"
                title="Today's Revenue"
                value={`₹${Math.round(metrics.todaySales).toLocaleString('en-IN')}`}
                subtitle="Live today booking value"
                onClick={() => { setActiveMenu('SA_OPERATIONS'); setActiveSub('SA_OPS_ORDERS'); setOpsSubView('ORDERS'); }}
              />
              <SparkKpiCard
                tone="gold"
                title="Net Profit (Verified)"
                value={`₹${Math.round(metrics.netProfit).toLocaleString('en-IN')}`}
                subtitle={metrics.missingRateItems > 0 ? `${metrics.missingRateItems} items missing cost` : 'Sales - COGS - Exp - Payroll'}
                onClick={() => { setActiveMenu('SA_REPORTS'); setActiveSub('SA_REP_ALL'); }}
              />
              <SparkKpiCard
                tone="ocean"
                title="Verified Collection"
                value={`₹${Math.round(metrics.verifiedCollection).toLocaleString('en-IN')}`}
                subtitle="Cash + UPI + Bank"
                onClick={() => { setActiveMenu('SA_OPERATIONS'); setActiveSub('SA_OPS_FINANCE'); setOpsSubView('FINANCE'); }}
              />
              <SparkKpiCard
                tone="surface"
                title="Monthly Sales"
                value={`₹${Math.round(metrics.monthlySales).toLocaleString('en-IN')}`}
                subtitle="Current billing month"
                onClick={() => { setActiveMenu('SA_OPERATIONS'); setActiveSub('SA_OPS_FINANCE'); setOpsSubView('FINANCE'); }}
              />
              <SparkKpiCard
                tone="surface"
                title="Total Outstanding"
                value={`₹${Math.round(metrics.totalOutstanding).toLocaleString('en-IN')}`}
                subtitle={`${retailers.length} shops`}
                onClick={() => { setActiveMenu('SA_OPERATIONS'); setActiveSub('SA_OPS_ORDERS'); setOpsSubView('SHOPKEEPERS'); }}
              />
              <SparkKpiCard
                tone="surface"
                title="Pending Admin Expenses"
                value={String(metrics.pendingAdminExp)}
                subtitle={`${metrics.pendingAllExp} total pending claims`}
                onClick={() => { setActiveMenu('SA_EXPENSES'); setActiveSub('SA_EXP_ALL'); }}
              />
              <SparkKpiCard
                tone="surface"
                title="Admin Accounts Active"
                value={String(adminUsers.filter((a) => a.status === 'ACTIVE').length)}
                subtitle={`${adminUsers.length} total Admins`}
                onClick={() => { setActiveMenu('SA_ADMIN_GOV'); setActiveSub('SA_GOV_ADMINS'); }}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7">
                <OrderTrendSvgChart orders={orders} days={trendDays} onChangeDays={setTrendDays} />
              </div>
              <div className="lg:col-span-5">
                <OrderStatusDonutChart orders={orders} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {renderBarChartCard('Company-wise Sales', 'Click for detailed report', biCharts.companyWise, 'COMPANY_SALES')}
              {renderBarChartCard('Salesman Performance', 'Click for salesman report', biCharts.salesmanWise, 'SALESMAN_PERFORMANCE')}
              {renderBarChartCard('Payment Collection Modes', 'Cash / UPI / Cheque breakdown', biCharts.paymentModes, 'PAYMENT_COLLECTION')}
            </div>

            <PhotoVsManualChart orders={orders} users={users} />
          </>
        )}

        {/* SA_ADMIN_GOV: Manage Admin Accounts, Hierarchy, Global Menus */}
        {activeMenu === 'SA_ADMIN_GOV' && activeSub === 'SA_GOV_ADMINS' && (
          <div className="space-y-5">
            <div className="mi-card p-5 space-y-4">
              <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#13A89E]" />
                <span>{isHindi ? 'नया एडमिन (Admin) खाता बनाएं' : 'Create Operations Admin Account'}</span>
              </h3>
              {adminMgmtMsg && (
                <div className={`p-3 rounded-xl border text-xs ${adminMgmtMsg.type === 'ok' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300' : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'}`}>
                  {adminMgmtMsg.msg}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <input type="text" placeholder="Full Name *" value={newAdminForm.name} onChange={(e) => setNewAdminForm((f) => ({ ...f, name: e.target.value }))} className="mi-input" />
                <input type="text" placeholder="10-Digit Mobile *" value={newAdminForm.phone} onChange={(e) => setNewAdminForm((f) => ({ ...f, phone: e.target.value }))} className="mi-input font-mono tabular-nums" />
                <input type="text" placeholder="Username *" value={newAdminForm.username} onChange={(e) => setNewAdminForm((f) => ({ ...f, username: e.target.value }))} className="mi-input font-mono" />
                <input type="password" placeholder="Initial Password *" value={newAdminForm.password} onChange={(e) => setNewAdminForm((f) => ({ ...f, password: e.target.value }))} className="mi-input" />
                <input type="email" placeholder="Email (Optional)" value={newAdminForm.email} onChange={(e) => setNewAdminForm((f) => ({ ...f, email: e.target.value }))} className="mi-input" />
                <input type="text" placeholder="Designation" value={newAdminForm.designation} onChange={(e) => setNewAdminForm((f) => ({ ...f, designation: e.target.value }))} className="mi-input" />
                <input type="number" placeholder="Monthly Salary" value={newAdminForm.salary} onChange={(e) => setNewAdminForm((f) => ({ ...f, salary: e.target.value }))} className="mi-input font-mono tabular-nums" />
                <button
                  type="button"
                  onClick={async () => {
                    const res = await createAdminUser({
                      name: newAdminForm.name,
                      phone: newAdminForm.phone,
                      email: newAdminForm.email || undefined,
                      username: newAdminForm.username,
                      password: newAdminForm.password || 'admin123',
                      designation: newAdminForm.designation,
                      salary: Number(newAdminForm.salary || 35000),
                    });
                    if (res.success) {
                      setAdminMgmtMsg({ type: 'ok', msg: `Admin account "${newAdminForm.username}" created.` });
                      setNewAdminForm({ name: '', phone: '', email: '', username: '', password: '', designation: 'Operations Admin', salary: '35000' });
                    } else {
                      setAdminMgmtMsg({ type: 'err', msg: res.error || 'Failed to create Admin' });
                    }
                  }}
                  className="mi-btn-primary text-xs cursor-pointer"
                >
                  + Create Admin
                </button>
              </div>
            </div>

            <div className="mi-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--erp-border)]">
                <h4 className="text-sm font-bold text-[var(--erp-text)]">Active &amp; Suspended Admin Accounts ({adminUsers.length})</h4>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border-b border-[var(--erp-border)]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Admin / Employee ID</th>
                      <th className="px-4 py-2.5 font-semibold">Login / Mobile</th>
                      <th className="px-4 py-2.5 font-semibold">Designation</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                      <th className="px-4 py-2.5 font-semibold text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--erp-border)]">
                    {adminUsers.map((adm) => (
                      <tr key={adm.id}>
                        <td className="px-4 py-2.5">
                          <div className="font-semibold">{adm.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">{adm.employeeId || adm.id}</div>
                        </td>
                        <td className="px-4 py-2.5 font-mono">{adm.username} · {adm.phone}</td>
                        <td className="px-4 py-2.5">{adm.designation || 'Admin'}</td>
                        <td className="px-4 py-2.5 font-semibold">
                          {adm.isBlocked || adm.status !== 'ACTIVE' ? (
                            <span className="text-red-600">Suspended / Blocked</span>
                          ) : (
                            <span className="text-emerald-600">Active</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() =>
                              updateAdminUser(adm.id, {
                                isBlocked: !adm.isBlocked,
                                status: adm.isBlocked ? 'ACTIVE' : 'INACTIVE',
                                employmentStatus: adm.isBlocked ? 'ACTIVE' : 'SUSPENDED',
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium"
                          >
                            {adm.isBlocked ? <UserCheck className="w-3 h-3 text-emerald-600" /> : <UserX className="w-3 h-3 text-red-600" />}
                            <span>{adm.isBlocked ? 'Activate' : 'Suspend'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateAdminUser(adm.id, { resetPassword: 'Admin@2026' });
                              setAdminMgmtMsg({ type: 'ok', msg: `Password reset for ${adm.name} to Admin@2026.` });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] font-medium"
                          >
                            <KeyRound className="w-3 h-3" />
                            <span>Reset Pwd</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="mi-card p-5 space-y-3">
              <h4 className="text-sm font-bold text-[var(--erp-text)]">Admin Activity Monitoring ({adminActivityLogs.length})</h4>
              <div className="divide-y divide-[var(--erp-border)] max-h-72 overflow-y-auto text-xs">
                {adminActivityLogs.map((l) => (
                  <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[var(--erp-text)]">{l.actorName}</span> · <span className="font-medium text-[#13A89E]">{l.targetTitle}</span>
                      <p className="text-[11px] text-[var(--erp-muted)]">{l.description}</p>
                    </div>
                    <span className="text-[11px] font-mono text-[var(--erp-muted)] shrink-0 tabular-nums">{l.timestamp}</span>
                  </div>
                ))}
                {adminActivityLogs.length === 0 && <p className="py-4 text-[var(--erp-muted)] text-center">No Admin activity recorded yet.</p>}
              </div>
            </div>
          </div>
        )}

        {activeMenu === 'SA_ADMIN_GOV' && activeSub === 'SA_GOV_HIERARCHY' && (
          <ExpenseWorkspace initialTab="CONFIG" allowedTabs={['CONFIG', 'REPORTS', 'APPROVALS']} />
        )}

        {activeMenu === 'SA_ADMIN_GOV' && activeSub === 'SA_GOV_MENUS' && (
          <div className="space-y-4">
            <div className="inline-flex p-1 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] gap-1 text-xs">
              <button type="button" onClick={() => setPermSubView('MENUS')} className={`px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer ${permSubView === 'MENUS' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'}`}>
                Role &amp; Employee Menu Permissions (14 Actions)
              </button>
              <button type="button" onClick={() => setPermSubView('GRANULAR')} className={`px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer ${permSubView === 'GRANULAR' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'}`}>
                Field Visibility &amp; Temporary Grants
              </button>
            </div>
            {permSubView === 'MENUS' ? <AdminMenuPermissionsTab /> : <AdminGranularPermissionsTab />}
          </div>
        )}

        {activeMenu === 'SA_EXPENSES' && <ExpenseWorkspace initialTab="APPROVALS" />}

        {activeMenu === 'SA_OPERATIONS' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 mi-card p-2 text-xs">
              {(
                [
                  ['ORDERS', 'Orders'],
                  ['PRODUCTS', 'Products & Brands'],
                  ['VISIBILITY', 'Price & Visibility (11 Rules)'],
                  ['BANKING', 'Banking, UPI & Gateway'],
                  ['PAYMENT_CONTROL', 'Payment Control Centre (15 KPI)'],
                  ['APPROVALS', 'Central Approvals (22)'],
                  ['SHOPKEEPERS', 'Shopkeepers'],
                  ['EMPLOYEES', 'Employees'],
                  ['EMP_KYC', 'Employee KYC Vault'],
                  ['SALESMEN', 'Salesmen KYC'],
                  ['INVENTORY', 'Inventory & Stock'],
                  ['STOCK_INWARD', 'Stock Inward & Rates'],
                  ['DAY_BOOK', 'Office Day Book'],
                  ['CASH_HANDOVERS', 'Employee Handovers'],
                  ['OFFICE_CLOSING', 'Daily Office Closing'],
                  ['BRANCHES', 'Branches & Warehouses'],
                  ['PURCHASE', 'Purchase & Suppliers'],
                  ['FINANCE', 'Finance & BUSY'],
                  ['PAYROLL', 'Payroll'],
                  ['ATTENDANCE', 'Attendance'],
                  ['LEAVES', 'Leaves & Holidays'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setOpsSubView(k)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition ${
                    opsSubView === k ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:bg-[var(--erp-surface-2)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {opsSubView === 'ORDERS' && <AdminOrdersTab onViewOrderInvoice={setInvoiceOrder} />}
            {opsSubView === 'PRODUCTS' && <AdminProductsTab />}
            {opsSubView === 'VISIBILITY' && <AdminProductVisibilityTab />}
            {opsSubView === 'BANKING' && <AdminBankingUpiTab initialTab="BANKS" />}
            {opsSubView === 'PAYMENT_CONTROL' && <PaymentControlCentre />}
            {opsSubView === 'APPROVALS' && <AdminApprovalsTab initialSubTab="CENTRAL_QUEUE" onViewOrderInvoice={setInvoiceOrder} />}
            {opsSubView === 'SHOPKEEPERS' && <AdminRetailersTab onViewOrderInvoice={setInvoiceOrder} />}
            {opsSubView === 'EMPLOYEES' && <AdminUsersDirectoryTab />}
            {opsSubView === 'EMP_KYC' && <EmployeeKycVerificationPanel />}
            {opsSubView === 'SALESMEN' && <AdminSalesmanManagementTab />}
            {opsSubView === 'INVENTORY' && <AdminInventoryTab />}
            {opsSubView === 'STOCK_INWARD' && <StockInwardPanel mode="ADMIN" />}
            {opsSubView === 'DAY_BOOK' && <BillerDayBookPanel />}
            {opsSubView === 'CASH_HANDOVERS' && <EmployeeCashHandoverCentre />}
            {opsSubView === 'OFFICE_CLOSING' && <DailyOfficeClosingPanel isAdminView={true} />}
            {opsSubView === 'BRANCHES' && <AdminWarehouseBranchTab />}
            {opsSubView === 'PURCHASE' && <AdminPurchaseTab />}
            {opsSubView === 'FINANCE' && <AdminBillingFinanceTab onViewOrderInvoice={setInvoiceOrder} />}
            {opsSubView === 'PAYROLL' && <AdminPayrollTab />}
            {opsSubView === 'ATTENDANCE' && <AdminAttendanceTab />}
            {opsSubView === 'LEAVES' && <AdminLeaveHolidayTab />}
          </div>
        )}

        {activeMenu === 'SA_REPORTS' && (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2 mi-card p-2 text-xs">
              {(
                [
                  ['BI_MASTER', 'Executive BI & Master Reports'],
                  ['PROFIT_LOSS', 'Profit & Loss (P&L)'],
                  ['DAILY_PACKING', 'Daily Packing Report'],
                  ['REPORT_HISTORY', 'Permanent Report History'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSaReportView(k)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition ${
                    saReportView === k ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:bg-[var(--erp-surface-2)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {saReportView === 'PROFIT_LOSS' && <ProfitAndLossPanel />}
            {saReportView === 'DAILY_PACKING' && <DailyPackingReportPanel />}
            {saReportView === 'REPORT_HISTORY' && <ReportHistoryPanel />}
            {saReportView === 'BI_MASTER' && (
              <>
                <div className="mi-card p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--erp-text)]">Executive BI Charts</h2>
                      <p className="text-xs text-[var(--erp-muted)]">Click any chart to open the matching exportable report</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['ALL', 'TODAY', 'YESTERDAY', 'THIS_WEEK', 'THIS_MONTH', 'LAST_MONTH', 'THIS_YEAR', 'CUSTOM'] as DatePreset[]).map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setDatePreset(p)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            datePreset === p ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
                          }`}
                        >
                          {p.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>
                  {datePreset === 'CUSTOM' && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <input type="date" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className="mi-input py-1 w-auto" />
                      <span>to</span>
                      <input type="date" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className="mi-input py-1 w-auto" />
                    </div>
                  )}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {renderBarChartCard('1. Daily Sales Trend', 'Active booking volume', biCharts.dailyTrend, 'SALES_REGISTER')}
                  {renderBarChartCard('2. Company-wise Sales', 'Brand performance', biCharts.companyWise, 'COMPANY_SALES')}
                  {renderBarChartCard('3. Product-wise Top SKUs', 'Highest selling items', biCharts.productWise, 'PRODUCT_SALES')}
                  {renderBarChartCard('4. Village-wise Sales', 'Territory revenue', biCharts.villageWise, 'SHOP_ORDER_HISTORY')}
                  {renderBarChartCard('5. Salesman Performance', 'Field team order value', biCharts.salesmanWise, 'SALESMAN_PERFORMANCE')}
                  {renderBarChartCard('6. Payment Collection Breakdown', 'Cash / UPI / Cheque', biCharts.paymentModes, 'PAYMENT_COLLECTION')}
                </div>
                <AdminReportsTab initialReport={reportInitialKey as 'SALES_REGISTER'} />
              </>
            )}
          </div>
        )}

        {activeMenu === 'SA_SYSTEM' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 mi-card p-2 text-xs">
              {(
                [
                  ['BACKUP', 'Database & Backup'],
                  ['AUDIT', 'Security & Audit Logs'],
                  ['INTEGRATIONS', 'BUSY & SMS Integrations'],
                  ['CMS', 'Website Sections & CMS'],
                  ['CATALOGUES', 'Catalogue PDFs'],
                  ['NOTICES', 'Smart Notices & T&C'],
                  ['SETTINGS', 'Global Settings'],
                  ['ACCOUNT', 'My Account & Password'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setSysSubView(k)}
                  className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer transition ${
                    sysSubView === k ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]' : 'text-[var(--erp-muted)] hover:bg-[var(--erp-surface-2)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            {sysSubView === 'BACKUP' && <AdminSystemSecurityTab />}
            {sysSubView === 'AUDIT' && <AdminAuditHistoryTab />}
            {sysSubView === 'CMS' && <AdminFrontPageCmsTab />}
            {sysSubView === 'CATALOGUES' && <AdminCataloguePdfTab />}
            {sysSubView === 'NOTICES' && <AdminNotificationsControlTab />}
            {sysSubView === 'SETTINGS' && <AdminGlobalSettingsTab />}
            {sysSubView === 'ACCOUNT' && <AccountCenterPanel />}
            {sysSubView === 'INTEGRATIONS' && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
                <h2 className="text-sm font-bold">BUSY Integration & Notification Channels</h2>
                {intFeedback && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{intFeedback}</span>
                  </div>
                )}
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>BUSY Enterprises 21 remains the official GST/accounting engine via CSV/JSON exports & PDF uploads.</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="font-semibold block mb-1">BUSY Accounting Mode</label>
                    <select value={intForm.busyIntegrationMode} onChange={(e) => setIntForm((f) => ({ ...f, busyIntegrationMode: e.target.value as 'MANUAL_CSV_AND_PDF' | 'API_READY' }))} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
                      <option value="MANUAL_CSV_AND_PDF">Structured CSV/JSON Export + Manual PDF Link</option>
                      <option value="API_READY">External BUSY Connector Endpoint Ready</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold block mb-1">BUSY Company Code</label>
                    <input type="text" value={intForm.busyCompanyCode} onChange={(e) => setIntForm((f) => ({ ...f, busyCompanyCode: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await updateIntegrationSettings(intForm);
                    setIntFeedback(res.success ? 'Integration preferences saved.' : res.error || 'Failed');
                  }}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 text-white font-semibold"
                >
                  Save Integration Settings
                </button>
              </div>
            )}
          </div>
        )}

        {activeMenu === 'SA_TEAM_CHAT' && <TeamChatModule />}
      </div>

      <InvoiceViewModal order={invoiceOrder} isOpen={Boolean(invoiceOrder)} onClose={() => setInvoiceOrder(null)} />
    </RoleSidebarLayout>
  );
};
