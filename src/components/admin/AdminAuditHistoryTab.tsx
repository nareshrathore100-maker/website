import React, { useEffect, useMemo, useState } from 'react';
import {
  History,
  Search,
  Package,
  FileText,
  Truck,
  IndianRupee,
  Store,
  Globe,
  Clock,
  Radio,
  Download,
  Pause,
  Play,
  FileSpreadsheet,
  Printer,
  ShieldCheck,
  Landmark,
  Wallet,
  UploadCloud,
  MapPin,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AuditLogEntry, UserRole } from '../../types';
import { exportRowsToExcel } from '../../utils/excelImportExport';

type HistorySubTab =
  | 'AUDIT_LOGS'
  | 'IMPORT_HISTORY'
  | 'OPENING_BALANCE'
  | 'PAYMENT_VERIFICATION'
  | 'BANKING_HISTORY'
  | 'APPROVAL_HISTORY';

export const AdminAuditHistoryTab: React.FC = () => {
  const {
    auditLogs,
    users,
    importHistoryLogs,
    openingBalanceHistory,
    paymentVerificationHistory,
    bankingConfigHistory,
    retailers,
    villageAssignmentHistory,
  } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<HistorySubTab>('AUDIT_LOGS');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRoleFilter, setSelectedRoleFilter] = useState<string>('ALL');
  const [selectedActionFilter, setSelectedActionFilter] = useState<string>('ALL');
  const [selectedChangeType, setSelectedChangeType] = useState<string>('ALL');
  const [selectedActorId, setSelectedActorId] = useState<string>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [livePaused, setLivePaused] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [liveLogs, setLiveLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    if (livePaused) {
      setSseConnected(false);
      return;
    }
    let token = '';
    try {
      token = localStorage.getItem('vyapar_token') || '';
    } catch {
      token = '';
    }
    if (!token) return;

    const es = new EventSource(`/api/events/stream?token=${encodeURIComponent(token)}`);
    es.onopen = () => setSseConnected(true);
    es.onerror = () => setSseConnected(false);
    es.addEventListener('activity', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as AuditLogEntry;
        if (parsed && parsed.id) {
          setLiveLogs((prev) => {
            if (prev.some((x) => x.id === parsed.id)) return prev;
            return [parsed, ...prev].slice(0, 100);
          });
        }
      } catch {
        // ignore malformed frame
      }
    });
    return () => {
      es.close();
      setSseConnected(false);
    };
  }, [livePaused]);

  const combinedLogs = useMemo(() => {
    const map = new Map<string, AuditLogEntry>();
    for (const item of liveLogs) map.set(item.id, item);
    for (const item of auditLogs) {
      if (!map.has(item.id)) map.set(item.id, item);
    }
    return Array.from(map.values());
  }, [liveLogs, auditLogs]);

  const flattenedApprovalHistory = useMemo(() => {
    const rows: Array<{
      id: string;
      category: 'SHOP_APPROVAL' | 'VILLAGE_HISTORY';
      subject: string;
      action: string;
      villageName: string;
      note: string;
      actorName: string;
      actorRole: string;
      timestamp: string;
    }> = [];
    retailers.forEach((r) => {
      (r.approvalHistory || []).forEach((h) => {
        rows.push({
          id: `ret-${r.id}-${h.id}`,
          category: 'SHOP_APPROVAL',
          subject: `${r.shopName} (${r.retailerCode || r.phone})`,
          action: h.action,
          villageName: h.villageName || r.village || '-',
          note: h.note || '-',
          actorName: h.actorName,
          actorRole: h.actorRole,
          timestamp: h.timestamp,
        });
      });
    });
    villageAssignmentHistory.forEach((vh) => {
      rows.push({
        id: `vil-${vh.id}`,
        category: 'VILLAGE_HISTORY',
        subject: `Village: ${vh.villageName}`,
        action: vh.action,
        villageName: vh.villageName,
        note: vh.reason || (vh.newSalesmanName ? `Salesman: ${vh.newSalesmanName}` : '-'),
        actorName: vh.actorName,
        actorRole: 'STAFF',
        timestamp: vh.timestamp,
      });
    });
    return rows.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [retailers, villageAssignmentHistory]);

  const getActionIcon = (type: AuditLogEntry['actionType']) => {
    switch (type) {
      case 'ORDER_CREATE':
        return <Package className="w-4 h-4 text-indigo-600" />;
      case 'PACKING_COMPLETE':
        return <Package className="w-4 h-4 text-purple-600" />;
      case 'BILLING_SYNC':
        return <FileText className="w-4 h-4 text-amber-600" />;
      case 'DELIVERY_DISPATCH':
      case 'DELIVERY_CONFIRM':
        return <Truck className="w-4 h-4 text-blue-600" />;
      case 'PAYMENT_COLLECT':
      case 'BALANCE_ADJUST':
        return <IndianRupee className="w-4 h-4 text-emerald-600" />;
      case 'FRONT_PAGE_UPDATE':
        return <Globe className="w-4 h-4 text-amber-500" />;
      case 'SHOPKEEPER_APPROVE':
      case 'SHOPKEEPER_EDIT':
        return <Store className="w-4 h-4 text-teal-600" />;
      default:
        return <History className="w-4 h-4 text-slate-500" />;
    }
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-slate-900 text-white';
      case 'BILLER':
        return 'bg-amber-100 text-amber-900';
      case 'PACKER':
        return 'bg-purple-100 text-purple-900';
      case 'SALESMAN':
        return 'bg-indigo-100 text-indigo-900';
      case 'DELIVERY_BOY':
        return 'bg-blue-100 text-blue-900';
      case 'RETAILER':
        return 'bg-teal-100 text-teal-900';
      default:
        return 'bg-slate-100 text-slate-700';
    }
  };

  const q = searchQuery.trim().toLowerCase();
  const inRange = (ts?: string) => {
    const isoDay = (ts || '').slice(0, 10);
    if (fromDate && isoDay && isoDay < fromDate) return false;
    if (toDate && isoDay && isoDay > toDate) return false;
    return true;
  };

  const filteredLogs = combinedLogs.filter(log => {
    const matchSearch =
      !q ||
      log.targetTitle.toLowerCase().includes(q) ||
      log.description.toLowerCase().includes(q) ||
      log.actorName.toLowerCase().includes(q) ||
      Boolean(log.village && log.village.toLowerCase().includes(q)) ||
      Boolean(log.shopkeeperName && log.shopkeeperName.toLowerCase().includes(q)) ||
      Boolean(log.recordId && log.recordId.toLowerCase().includes(q)) ||
      Boolean(log.badge && log.badge.toLowerCase().includes(q));

    const matchRole = selectedRoleFilter === 'ALL' || log.actorRole === selectedRoleFilter;
    const matchAction = selectedActionFilter === 'ALL' || log.actionType === selectedActionFilter;
    const matchChangeType = selectedChangeType === 'ALL' || log.changeType === selectedChangeType;
    const matchActor = selectedActorId === 'ALL' || log.actorId === selectedActorId;
    return matchSearch && matchRole && matchAction && matchChangeType && matchActor && inRange(log.serverTime || log.timestamp);
  });

  const filteredImports = useMemo(
    () =>
      importHistoryLogs.filter(
        (item) =>
          inRange(item.timestamp) &&
          (!q ||
            item.importType.toLowerCase().includes(q) ||
            (item.filename || '').toLowerCase().includes(q) ||
            item.actorName.toLowerCase().includes(q))
      ),
    [importHistoryLogs, q, fromDate, toDate]
  );

  const filteredObHistory = useMemo(
    () =>
      openingBalanceHistory.filter(
        (item) =>
          inRange(item.timestamp) &&
          (!q ||
            item.retailerName.toLowerCase().includes(q) ||
            (item.retailerCode || '').toLowerCase().includes(q) ||
            item.actorName.toLowerCase().includes(q) ||
            (item.remarks || '').toLowerCase().includes(q))
      ),
    [openingBalanceHistory, q, fromDate, toDate]
  );

  const filteredPayVerify = useMemo(
    () =>
      paymentVerificationHistory.filter(
        (item) =>
          inRange(item.timestamp) &&
          (!q ||
            item.receiptNumber.toLowerCase().includes(q) ||
            item.retailerName.toLowerCase().includes(q) ||
            item.action.toLowerCase().includes(q) ||
            item.actorName.toLowerCase().includes(q) ||
            (item.remarks || '').toLowerCase().includes(q))
      ),
    [paymentVerificationHistory, q, fromDate, toDate]
  );

  const filteredBankingHistory = useMemo(
    () =>
      bankingConfigHistory.filter(
        (item) =>
          inRange(item.timestamp) &&
          (!q ||
            item.label.toLowerCase().includes(q) ||
            item.details.toLowerCase().includes(q) ||
            item.actorName.toLowerCase().includes(q) ||
            item.action.toLowerCase().includes(q))
      ),
    [bankingConfigHistory, q, fromDate, toDate]
  );

  const filteredApprovalHistory = useMemo(
    () =>
      flattenedApprovalHistory.filter(
        (item) =>
          inRange(item.timestamp) &&
          (!q ||
            item.subject.toLowerCase().includes(q) ||
            item.villageName.toLowerCase().includes(q) ||
            item.action.toLowerCase().includes(q) ||
            item.actorName.toLowerCase().includes(q) ||
            item.note.toLowerCase().includes(q))
      ),
    [flattenedApprovalHistory, q, fromDate, toDate]
  );

  const buildCurrentTabExportRows = (): Record<string, unknown>[] => {
    switch (activeSubTab) {
      case 'AUDIT_LOGS':
        return filteredLogs.map((l) => ({
          ID: l.id,
          Timestamp: l.serverTime || l.timestamp,
          Actor: l.actorName,
          Role: l.actorRole,
          Action: l.actionType,
          Title: l.targetTitle,
          Description: l.description,
          Village: l.village || '',
          Shopkeeper: l.shopkeeperName || '',
          Amount: l.amount ?? '',
        }));
      case 'IMPORT_HISTORY':
        return filteredImports.map((i) => ({
          ID: i.id,
          Entity: i.importType,
          Filename: i.filename || '-',
          TotalRows: i.totalRows,
          Created: i.createdCount,
          Updated: i.updatedCount,
          Skipped: i.skippedCount,
          Failed: i.failedCount,
          Actor: `${i.actorName} (${i.actorRole})`,
          Timestamp: i.timestamp,
        }));
      case 'OPENING_BALANCE':
        return filteredObHistory.map((h) => ({
          ID: h.id,
          Shopkeeper: h.retailerName,
          Code: h.retailerCode || '-',
          PrevBalance: `${h.previousBalance} (${h.previousType})`,
          NewBalance: `${h.newBalance} (${h.newType})`,
          AsOnDate: h.asOnDate || '-',
          Source: h.source,
          Remarks: h.remarks || '-',
          Actor: `${h.actorName} (${h.actorRole})`,
          Timestamp: h.timestamp,
        }));
      case 'PAYMENT_VERIFICATION':
        return filteredPayVerify.map((p) => ({
          ID: p.id,
          ReceiptNo: p.receiptNumber,
          Shopkeeper: p.retailerName,
          Action: p.action,
          StatusChange: `${p.previousStatus} -> ${p.newStatus}`,
          Allocations: (p.allocatedInvoices || []).map((a) => `${a.invoiceNumber}:₹${a.amount}`).join('; '),
          Remarks: p.remarks || '-',
          Actor: `${p.actorName} (${p.actorRole})`,
          Timestamp: p.timestamp,
        }));
      case 'BANKING_HISTORY':
        return filteredBankingHistory.map((b) => ({
          ID: b.id,
          Type: b.configType,
          Label: b.label,
          Action: b.action,
          Details: b.details,
          Actor: `${b.actorName} (${b.actorRole})`,
          Timestamp: b.timestamp,
        }));
      case 'APPROVAL_HISTORY':
        return filteredApprovalHistory.map((a) => ({
          ID: a.id,
          Category: a.category,
          Subject: a.subject,
          Action: a.action,
          Village: a.villageName,
          Note: a.note,
          Actor: `${a.actorName} (${a.actorRole})`,
          Timestamp: a.timestamp,
        }));
    }
  };

  const exportCsv = () => {
    const rows = buildCurrentTabExportRows();
    const filename = `monika_${activeSubTab.toLowerCase()}_${new Date().toISOString().slice(0, 10)}`;
    exportRowsToExcel(filename, activeSubTab, rows, 'csv');
  };

  const exportXlsx = () => {
    const rows = buildCurrentTabExportRows();
    const filename = `monika_${activeSubTab.toLowerCase()}_${new Date().toISOString().slice(0, 10)}`;
    exportRowsToExcel(filename, activeSubTab, rows, 'xlsx');
  };

  const subTabs: Array<{ id: HistorySubTab; label: string; count: number; icon: React.ReactNode }> = [
    { id: 'AUDIT_LOGS', label: 'System Audit Stream', count: combinedLogs.length, icon: <Radio className="w-3.5 h-3.5" /> },
    { id: 'IMPORT_HISTORY', label: 'Bulk Import Logs', count: importHistoryLogs.length, icon: <UploadCloud className="w-3.5 h-3.5" /> },
    { id: 'OPENING_BALANCE', label: 'Opening Balance History', count: openingBalanceHistory.length, icon: <Wallet className="w-3.5 h-3.5" /> },
    { id: 'PAYMENT_VERIFICATION', label: 'Payment Verification History', count: paymentVerificationHistory.length, icon: <ShieldCheck className="w-3.5 h-3.5" /> },
    { id: 'BANKING_HISTORY', label: 'Banking & UPI Audit', count: bankingConfigHistory.length, icon: <Landmark className="w-3.5 h-3.5" /> },
    { id: 'APPROVAL_HISTORY', label: 'Shop & Village History', count: flattenedApprovalHistory.length, icon: <MapPin className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-5">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 rounded-2xl p-5 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-indigo-300 uppercase tracking-wider">
                Append-Only Enterprise Audit &amp; Permanent History Centre
              </span>
            </div>
            <h2 className="text-lg font-black tracking-tight">
              अपरिवर्तनीय सिस्टम ऑडिट, बल्क इम्पोर्ट, ओपनिंग बैलेंस व भुगतान सत्यापन इतिहास
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              सभी लॉग स्थायी (Immutable Append-Only) हैं — इन्हें एडिट या डिलीट नहीं किया जा सकता। OTP, पासवर्ड या पिन कभी लॉग नहीं होते।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {activeSubTab === 'AUDIT_LOGS' && (
              <button
                type="button"
                onClick={() => setLivePaused(p => !p)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {livePaused ? <Play className="w-3.5 h-3.5 text-emerald-400" /> : <Pause className="w-3.5 h-3.5 text-amber-300" />}
                {livePaused ? 'Resume Live' : sseConnected ? 'Live Stream ON' : 'Connecting...'}
              </button>
            )}
            <button
              type="button"
              onClick={exportCsv}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button
              type="button"
              onClick={exportXlsx}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> Excel (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>
      </div>

      {/* History Sub-Tabs */}
      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-2xl border border-slate-200">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveSubTab(t.id)}
            className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              activeSubTab === t.id
                ? 'bg-slate-900 text-white'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
            <span className={`px-1.5 py-0.2 rounded font-mono text-[10px] ${activeSubTab === t.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'}`}>
              {t.count}
            </span>
          </button>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2 flex-wrap text-xs">
          {activeSubTab === 'AUDIT_LOGS' && (
            <>
              <select
                value={selectedRoleFilter}
                onChange={e => setSelectedRoleFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 font-bold text-slate-800 bg-white focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">सभी रोल्स (All Roles)</option>
                <option value="SUPER_ADMIN">Super Admin</option>
                <option value="ADMIN">Admin</option>
                <option value="BILLER">Biller</option>
                <option value="PACKER">Packer</option>
                <option value="SALESMAN">Salesman</option>
                <option value="DELIVERY_BOY">Delivery Boy</option>
                <option value="RETAILER">Shopkeeper</option>
              </select>

              <select
                value={selectedActorId}
                onChange={e => setSelectedActorId(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white"
              >
                <option value="ALL">All Employees / Users</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                ))}
              </select>

              <select
                value={selectedActionFilter}
                onChange={e => setSelectedActionFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">सभी कार्य (All Actions)</option>
                <option value="ORDER_CREATE">Order Create</option>
                <option value="ORDER_MODIFY">Order Modify</option>
                <option value="ORDER_UNLOCK">Admin Unlock Order</option>
                <option value="PACKING_COMPLETE">Packing Complete / Verify</option>
                <option value="SELF_PACKING">Biller Self Packing</option>
                <option value="BILLING_SYNC">BUSY Billing</option>
                <option value="DELIVERY_DISPATCH">Delivery Dispatch</option>
                <option value="DELIVERY_CONFIRM">Delivery Confirm</option>
                <option value="DELIVERY_DISCREPANCY">Delivery Discrepancy</option>
                <option value="COLLECTION_CLOSING">Collection Closing</option>
                <option value="PAYMENT_COLLECT">Payment Collect</option>
                <option value="VILLAGE_MGMT">Village &amp; Route Assignment</option>
                <option value="CREDIT_AGREEMENT">Credit Agreement</option>
                <option value="CREDIT_REMINDER">Overdue Reminder / Promise</option>
                <option value="CONTACT_UPDATE">Contact Settings Update</option>
                <option value="POLICY_UPDATE">CMS Policy Update</option>
              </select>

              <select
                value={selectedChangeType}
                onChange={e => setSelectedChangeType(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 font-semibold text-slate-800 bg-white"
              >
                <option value="ALL">All Change Types</option>
                <option value="CONFIG_CHANGE">System Settings (Config)</option>
                <option value="RECORD_EDIT">Record Edits</option>
                <option value="RESTRICTED_CORRECTION">Restricted Unlock / Correction</option>
                <option value="SECURITY">Security &amp; Login</option>
                <option value="WORKFLOW">Workflow</option>
              </select>
            </>
          )}

          <input
            type="date"
            value={fromDate}
            onChange={e => setFromDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
          />
          <input
            type="date"
            value={toDate}
            onChange={e => setToDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-800"
          />

          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2" />
            <input
              type="text"
              placeholder="खोजें (दुकान, रसीद, फाइल, कर्मचारी, गाँव)..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* TAB 1: SYSTEM AUDIT LOGS */}
      {activeSubTab === 'AUDIT_LOGS' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Radio className={`w-4 h-4 ${sseConnected ? 'text-emerald-600' : 'text-indigo-600'}`} />
              <span>कंपनी गतिविधि टाइमलाइन ({filteredLogs.length} रिकॉर्ड)</span>
            </h3>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              खोजे गए फिल्टर के अनुसार कोई ऑडिट रिकॉर्ड नहीं मिला।
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map(log => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-xl bg-slate-100 shrink-0 mt-0.5">
                      {getActionIcon(log.actionType)}
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-bold text-slate-900 text-xs">{log.targetTitle}</h4>
                        {log.badge && (
                          <span className="px-1.5 py-0.2 rounded bg-slate-100 border border-slate-200 text-slate-700 font-mono text-[10px] font-bold">
                            {log.badge}
                          </span>
                        )}
                        {log.amount && (
                          <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200 text-[11px]">
                            ₹{log.amount.toLocaleString('en-IN')}
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 text-xs leading-relaxed max-w-2xl">
                        {log.description}
                      </p>
                      {(log.oldValue || log.newValue || log.reason || log.changeType) && (
                        <div className="text-[11px] font-mono text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5">
                          {log.changeType && <span>Type: {log.changeType}</span>}
                          {(log.oldValue || log.newValue) && (
                            <span>
                              Value: <span className="text-rose-600">{log.oldValue || '—'}</span> →{' '}
                              <span className="text-emerald-700 font-bold">{log.newValue || '—'}</span>
                            </span>
                          )}
                          {log.reason && <span className="font-sans">Reason: {log.reason}</span>}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${getRoleBadge(log.actorRole)}`}>
                      {log.actorName.split('(')[0].trim()}
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {log.timestamp}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: BULK IMPORT HISTORY */}
      {activeSubTab === 'IMPORT_HISTORY' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-black text-slate-900">Bulk Excel / CSV Import History ({filteredImports.length})</h3>
          {filteredImports.length === 0 ? (
            <p className="text-center py-10 text-slate-400">कोई बल्क इम्पोर्ट इतिहास उपलब्ध नहीं है।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5">Type</th>
                    <th className="p-2.5">Filename</th>
                    <th className="p-2.5 text-right">Total</th>
                    <th className="p-2.5 text-right">Created</th>
                    <th className="p-2.5 text-right">Updated</th>
                    <th className="p-2.5 text-right">Skipped</th>
                    <th className="p-2.5 text-right">Failed</th>
                    <th className="p-2.5">Actor</th>
                    <th className="p-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredImports.map((imp) => (
                    <tr key={imp.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5 font-bold text-indigo-700">{imp.importType}</td>
                      <td className="p-2.5 font-mono">{imp.filename || '-'}</td>
                      <td className="p-2.5 text-right font-mono">{imp.totalRows}</td>
                      <td className="p-2.5 text-right font-mono text-emerald-700 font-bold">{imp.createdCount}</td>
                      <td className="p-2.5 text-right font-mono text-blue-700 font-bold">{imp.updatedCount}</td>
                      <td className="p-2.5 text-right font-mono text-amber-700">{imp.skippedCount}</td>
                      <td className="p-2.5 text-right font-mono text-rose-700 font-bold">{imp.failedCount}</td>
                      <td className="p-2.5">{imp.actorName} ({imp.actorRole})</td>
                      <td className="p-2.5 font-mono text-slate-500">{new Date(imp.timestamp).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OPENING BALANCE HISTORY */}
      {activeSubTab === 'OPENING_BALANCE' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-black text-slate-900">Opening Balance Audit Trail ({filteredObHistory.length})</h3>
          {filteredObHistory.length === 0 ? (
            <p className="text-center py-10 text-slate-400">कोई ओपनिंग बैलेंस अपडेट लॉग नहीं मिला।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5">Shopkeeper</th>
                    <th className="p-2.5">Previous Balance</th>
                    <th className="p-2.5">New Balance</th>
                    <th className="p-2.5">As On Date</th>
                    <th className="p-2.5">Source</th>
                    <th className="p-2.5">Remarks</th>
                    <th className="p-2.5">Actor</th>
                    <th className="p-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredObHistory.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5 font-bold">{h.retailerName} {h.retailerCode ? `(${h.retailerCode})` : ''}</td>
                      <td className="p-2.5 font-mono text-rose-700">₹{(h.previousBalance ?? 0).toLocaleString('en-IN')} ({h.previousType})</td>
                      <td className="p-2.5 font-mono font-bold text-emerald-700">₹{h.newBalance.toLocaleString('en-IN')} ({h.newType})</td>
                      <td className="p-2.5 font-mono">{h.asOnDate || '-'}</td>
                      <td className="p-2.5 font-bold text-indigo-700">{h.source}</td>
                      <td className="p-2.5 text-slate-600">{h.remarks || '-'}</td>
                      <td className="p-2.5">{h.actorName} ({h.actorRole})</td>
                      <td className="p-2.5 font-mono text-slate-500">{new Date(h.timestamp).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: PAYMENT VERIFICATION HISTORY */}
      {activeSubTab === 'PAYMENT_VERIFICATION' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-black text-slate-900">Payment Verification &amp; Allocation Audit ({filteredPayVerify.length})</h3>
          {filteredPayVerify.length === 0 ? (
            <p className="text-center py-10 text-slate-400">कोई भुगतान सत्यापन इतिहास उपलब्ध नहीं है।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5">Receipt #</th>
                    <th className="p-2.5">Shopkeeper</th>
                    <th className="p-2.5">Action</th>
                    <th className="p-2.5">Status Transition</th>
                    <th className="p-2.5">Allocated Invoices</th>
                    <th className="p-2.5">Remarks</th>
                    <th className="p-2.5">Actor</th>
                    <th className="p-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredPayVerify.map((pv) => (
                    <tr key={pv.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5 font-mono font-bold text-indigo-700">{pv.receiptNumber}</td>
                      <td className="p-2.5 font-semibold">{pv.retailerName}</td>
                      <td className="p-2.5 font-bold">{pv.action}</td>
                      <td className="p-2.5 font-mono">
                        <span className="text-slate-500">{pv.previousStatus}</span> → <strong className="text-emerald-700">{pv.newStatus}</strong>
                      </td>
                      <td className="p-2.5 font-mono text-[11px]">
                        {(pv.allocatedInvoices || []).length > 0
                          ? (pv.allocatedInvoices || []).map((a) => `${a.invoiceNumber}: ₹${a.amount}`).join(', ')
                          : '-'}
                      </td>
                      <td className="p-2.5 text-slate-600">{pv.remarks || '-'}</td>
                      <td className="p-2.5">{pv.actorName} ({pv.actorRole})</td>
                      <td className="p-2.5 font-mono text-slate-500">{new Date(pv.timestamp).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: BANKING & UPI CONFIG HISTORY */}
      {activeSubTab === 'BANKING_HISTORY' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-black text-slate-900">Company Bank &amp; UPI Audit History ({filteredBankingHistory.length})</h3>
          {filteredBankingHistory.length === 0 ? (
            <p className="text-center py-10 text-slate-400">कोई बैंकिंग/UPI परिवर्तन रिकॉर्ड उपलब्ध नहीं है।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5">Type</th>
                    <th className="p-2.5">Label</th>
                    <th className="p-2.5">Action</th>
                    <th className="p-2.5">Details</th>
                    <th className="p-2.5">Actor</th>
                    <th className="p-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBankingHistory.map((bh) => (
                    <tr key={bh.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5 font-bold text-indigo-700">{bh.configType}</td>
                      <td className="p-2.5 font-semibold">{bh.label}</td>
                      <td className="p-2.5 font-bold">{bh.action}</td>
                      <td className="p-2.5 text-slate-600">{bh.details}</td>
                      <td className="p-2.5">{bh.actorName} ({bh.actorRole})</td>
                      <td className="p-2.5 font-mono text-slate-500">{new Date(bh.timestamp).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 6: SHOP APPROVAL & VILLAGE HISTORY */}
      {activeSubTab === 'APPROVAL_HISTORY' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 text-xs">
          <h3 className="text-sm font-black text-slate-900">Shopkeeper Registration &amp; Village History ({filteredApprovalHistory.length})</h3>
          {filteredApprovalHistory.length === 0 ? (
            <p className="text-center py-10 text-slate-400">कोई दुकानदार अनुमोदन या ग्राम इतिहास उपलब्ध नहीं है।</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5">Category</th>
                    <th className="p-2.5">Shop / Village</th>
                    <th className="p-2.5">Action</th>
                    <th className="p-2.5">Village</th>
                    <th className="p-2.5">Note</th>
                    <th className="p-2.5">Actor</th>
                    <th className="p-2.5">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredApprovalHistory.map((ah) => (
                    <tr key={ah.id} className="hover:bg-slate-50/70">
                      <td className="p-2.5 font-bold text-teal-700">{ah.category}</td>
                      <td className="p-2.5 font-semibold">{ah.subject}</td>
                      <td className="p-2.5 font-bold">{ah.action}</td>
                      <td className="p-2.5">{ah.villageName}</td>
                      <td className="p-2.5 text-slate-600">{ah.note}</td>
                      <td className="p-2.5">{ah.actorName} ({ah.actorRole})</td>
                      <td className="p-2.5 font-mono text-slate-500">{new Date(ah.timestamp).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
