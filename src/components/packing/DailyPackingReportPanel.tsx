import React, { useEffect, useMemo, useState } from 'react';
import { Download, Printer, RefreshCw, PackageCheck, Clock, AlertTriangle, PauseCircle, MessageSquareWarning } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const DailyPackingReportPanel: React.FC = () => {
  const { users, fetchDailyPackingReport, openOrderDiscussion } = useApp();
  const [dateFilter, setDateFilter] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [packerFilter, setPackerFilter] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>('ALL');
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<any>(null);

  const packersList = useMemo(
    () => users.filter((u) => u.role === 'PACKER' && !u.isDisabled),
    [users]
  );

  const loadReport = async () => {
    setLoading(true);
    try {
      const data = await fetchDailyPackingReport({
        date: dateFilter || undefined,
        packerId: packerFilter || undefined,
        source: sourceFilter === 'ALL' ? undefined : sourceFilter,
      });
      setReport(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport();
  }, [dateFilter, packerFilter, sourceFilter]);

  const fmtDuration = (sec: number) => {
    if (!sec || sec <= 0) return '-';
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  };

  const handleExportCsv = () => {
    if (!report?.orders) return;
    const headers = [
      'Order Number',
      'Shopkeeper',
      'Village',
      'Source',
      'Priority',
      'Status',
      'Packer',
      'Packing Ref',
      'Carton',
      'Thaila',
      'Katta',
      'Loose',
      'Total Packages',
      'Duration (sec)',
    ];
    const rows = report.orders.map((o: any) => [
      o.orderNumber,
      o.retailerName,
      o.village,
      o.placedByRole,
      o.packingPriority,
      o.status,
      o.packerName,
      o.activePackingRefNumber || '',
      o.packedBoxesCount || 0,
      o.packedTheliCount || 0,
      o.packedKattaCount || 0,
      o.otherPackageCount || 0,
      o.totalNagCount || 0,
      o.packingDurationSeconds || 0,
    ]);
    const csv = [
      headers.join(','),
      ...rows.map((r: any[]) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daily-packing-report-${dateFilter || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summary = report?.summary;
  const mat = summary?.materialsTotals || { carton: 0, thaila: 0, katta: 0, loose: 0, totalPackages: 0 };

  return (
    <div className="space-y-4 text-xs">
      <div className="mi-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-[#13A89E]" />
              <span>Daily Packing Report (दैनिक पैकिंग व मटेरियल रिपोर्ट)</span>
            </h3>
            <p className="text-[11px] text-[var(--erp-muted)]">
              Order completion, packer productivity, Carton/Thaila/Katta/Loose totals &amp; clarifications
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => void loadReport()} className="mi-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button type="button" onClick={handleExportCsv} className="mi-btn-primary px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button type="button" onClick={() => window.print()} className="mi-btn-outline px-2.5 py-1.5 text-xs inline-flex items-center gap-1">
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 pt-2 border-t border-[var(--erp-border)]">
          <div>
            <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Date (Blank = All)</label>
            <div className="flex gap-1">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="mi-input py-1.5 flex-1"
              />
              {dateFilter && (
                <button type="button" onClick={() => setDateFilter('')} className="mi-btn-outline px-2 py-1 text-[10px]">
                  All
                </button>
              )}
            </div>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Packer</label>
            <select value={packerFilter} onChange={(e) => setPackerFilter(e.target.value)} className="mi-input py-1.5">
              <option value="">All Packers</option>
              {packersList.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold text-[var(--erp-muted)] mb-1">Order Source</label>
            <select value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)} className="mi-input py-1.5">
              <option value="ALL">All Sources</option>
              <option value="RETAILER">Shopkeeper Self</option>
              <option value="SALESMAN">Salesman</option>
              <option value="BILLER">Biller / Office</option>
            </select>
          </div>
          <div className="flex items-end">
            <div className="w-full px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-mono flex items-center justify-between">
              <span className="text-[11px] text-[var(--erp-muted)]">Avg Pack Time:</span>
              <strong className="text-[#13A89E]">{fmtDuration(summary?.avgPackingTimeSeconds || 0)}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 6 Summary KPIs + 4 Material Totals */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="mi-card p-3">
          <p className="text-[11px] text-[var(--erp-muted)] font-semibold">Orders Received</p>
          <p className="text-xl font-black font-mono mt-0.5 text-[var(--erp-text)]">{summary?.totalReceived ?? 0}</p>
        </div>
        <div className="mi-card p-3">
          <p className="text-[11px] text-emerald-600 font-semibold">Packing Completed</p>
          <p className="text-xl font-black font-mono mt-0.5 text-emerald-600">{summary?.completed ?? 0}</p>
        </div>
        <div className="mi-card p-3">
          <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1"><AlertTriangle className="w-3 h-3" /> Emergency Done</p>
          <p className="text-xl font-black font-mono mt-0.5 text-rose-600">{summary?.emergencyCompleted ?? 0}</p>
        </div>
        <div className="mi-card p-3">
          <p className="text-[11px] text-amber-600 font-semibold flex items-center gap-1"><PauseCircle className="w-3 h-3" /> On Hold</p>
          <p className="text-xl font-black font-mono mt-0.5 text-amber-600">{summary?.onHold ?? 0}</p>
        </div>
        <div className="mi-card p-3">
          <p className="text-[11px] text-purple-600 font-semibold flex items-center gap-1"><MessageSquareWarning className="w-3 h-3" /> Clarification</p>
          <p className="text-xl font-black font-mono mt-0.5 text-purple-600">{summary?.awaitingClarification ?? 0}</p>
        </div>
        <div className="mi-card p-3">
          <p className="text-[11px] text-[#13A89E] font-semibold flex items-center gap-1"><Clock className="w-3 h-3" /> Total Packages</p>
          <p className="text-xl font-black font-mono mt-0.5 text-[#13A89E]">{mat.totalPackages}</p>
        </div>
      </div>

      {/* 4-Material Summary Strip */}
      <div className="mi-card p-3 grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono tabular-nums">
        <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
          <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Carton Used</span>
          <strong className="text-base text-[var(--erp-text)]">{mat.carton}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
          <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Thaila Used</span>
          <strong className="text-base text-[var(--erp-text)]">{mat.thaila}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
          <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Katta Used</span>
          <strong className="text-base text-[var(--erp-text)]">{mat.katta}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
          <span className="text-[10px] font-sans text-[var(--erp-muted)] block">Loose Packages</span>
          <strong className="text-base text-[var(--erp-text)]">{mat.loose}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[#13A89E]/12 border border-[#13A89E]/30 col-span-2 sm:col-span-1">
          <span className="text-[10px] font-sans text-[#0F8C84] dark:text-[#7EE6DE] font-bold block">Total Packages</span>
          <strong className="text-base text-[#0F8C84] dark:text-[#7EE6DE]">{mat.totalPackages}</strong>
        </div>
      </div>

      {/* Packer Productivity Table */}
      <div className="mi-card p-4 space-y-2">
        <h4 className="font-bold text-[var(--erp-text)]">Packer-wise Packing Output &amp; Materials</h4>
        <div className="erp-table-wrap">
          <table className="mi-table w-full text-left">
            <thead>
              <tr>
                <th>Packer Name</th>
                <th className="text-right">Completed</th>
                <th className="text-right">Emergency</th>
                <th className="text-right">In Progress</th>
                <th className="text-right">On Hold</th>
                <th className="text-right">Carton</th>
                <th className="text-right">Thaila</th>
                <th className="text-right">Katta</th>
                <th className="text-right">Loose</th>
                <th className="text-right">Total Pkg</th>
                <th className="text-right">Avg Time</th>
              </tr>
            </thead>
            <tbody>
              {(report?.packerWorkHistory || []).map((pw: any) => (
                <tr key={pw.packerId}>
                  <td className="font-bold text-[var(--erp-text)]">{pw.packerName}</td>
                  <td className="text-right font-mono font-bold text-emerald-600">{pw.totalCompleted}</td>
                  <td className="text-right font-mono text-rose-600">{pw.emergencyCompleted}</td>
                  <td className="text-right font-mono">{pw.inProgressCount}</td>
                  <td className="text-right font-mono text-amber-600">{pw.holdCount}</td>
                  <td className="text-right font-mono">{pw.totalCartons}</td>
                  <td className="text-right font-mono">{pw.totalThaila}</td>
                  <td className="text-right font-mono">{pw.totalKatta}</td>
                  <td className="text-right font-mono">{pw.totalLoose}</td>
                  <td className="text-right font-mono font-bold text-[#13A89E]">{pw.totalPackages}</td>
                  <td className="text-right font-mono">{fmtDuration(pw.avgPackingTimeSeconds)}</td>
                </tr>
              ))}
              {(!report?.packerWorkHistory || report.packerWorkHistory.length === 0) && (
                <tr>
                  <td colSpan={11} className="py-6 text-center text-[var(--erp-muted)]">No packing records found for selected filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Packing Log */}
      <div className="mi-card p-4 space-y-2">
        <h4 className="font-bold text-[var(--erp-text)]">Order-wise Packing Breakdown ({report?.orders?.length || 0})</h4>
        <div className="erp-table-wrap">
          <table className="mi-table w-full text-left">
            <thead>
              <tr>
                <th>Order #</th>
                <th>Shopkeeper &amp; Village</th>
                <th>Source / Priority</th>
                <th>Packer / Ref</th>
                <th className="text-right">Carton / Thaila / Katta / Loose</th>
                <th className="text-right">Total Pkg</th>
                <th>Status</th>
                <th className="text-right">Chat</th>
              </tr>
            </thead>
            <tbody>
              {(report?.orders || []).map((o: any) => (
                <tr key={o.id}>
                  <td className="font-mono font-bold text-[var(--erp-text)]">{o.orderNumber}</td>
                  <td>
                    <div className="font-semibold text-[var(--erp-text)]">{o.retailerName}</div>
                    <div className="text-[10px] text-[var(--erp-muted)]">{o.village}</div>
                  </td>
                  <td>
                    <span className="font-bold">{o.placedByRole}</span>
                    {o.isEmergency || o.packingPriority === 'URGENT' ? (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-600 text-[10px] font-bold">EMERGENCY</span>
                    ) : (
                      <span className="ml-1.5 text-[10px] text-[var(--erp-muted)]">{o.packingPriority}</span>
                    )}
                  </td>
                  <td>
                    <div className="font-semibold text-[var(--erp-text)]">{o.packerName}</div>
                    {o.activePackingRefNumber && <div className="font-mono text-[10px] text-[#13A89E]">{o.activePackingRefNumber}</div>}
                  </td>
                  <td className="text-right font-mono tabular-nums">
                    {o.packedBoxesCount}C · {o.packedTheliCount}T · {o.packedKattaCount}K · {o.otherPackageCount}L
                  </td>
                  <td className="text-right font-mono font-bold text-[#13A89E]">{o.totalNagCount}</td>
                  <td className="font-bold text-[10px]">{o.status}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      onClick={() => openOrderDiscussion(o.id)}
                      className="px-2 py-1 rounded-lg bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold text-[10px] cursor-pointer"
                    >
                      Discuss
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
