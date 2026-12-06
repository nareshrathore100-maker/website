import React, { useState, useEffect, useCallback } from 'react';
import {
  TrendingUp,
  Download,
  FileSpreadsheet,
  Printer,
  BookmarkCheck,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import type { ProfitAndLossReport } from '../../types/index';
import { erpApiFetch, formatInr } from '../../utils/erpApi';
import {
  exportProfitAndLossPdf,
  exportProfitAndLossExcel,
} from '../../utils/erpReportExporter';

const PRESETS = [
  { key: 'TODAY', label: 'Today' },
  { key: 'YESTERDAY', label: 'Yesterday' },
  { key: 'THIS_WEEK', label: 'This Week' },
  { key: 'THIS_MONTH', label: 'This Month' },
  { key: 'PREVIOUS_MONTH', label: 'Previous Month' },
  { key: 'FINANCIAL_YEAR', label: 'Financial Year' },
  { key: 'CUSTOM', label: 'Custom Range' },
] as const;

export const ProfitAndLossPanel: React.FC = () => {
  const [preset, setPreset] = useState<string>('THIS_MONTH');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [report, setReport] = useState<ProfitAndLossReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [noticeMsg, setNoticeMsg] = useState('');
  const [activeView, setActiveView] = useState<
    'PRODUCT' | 'BRAND' | 'CATEGORY' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'EXPENSES'
  >('PRODUCT');

  const fetchReport = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({ preset });
      if (preset === 'CUSTOM' && dateFrom && dateTo) {
        qs.set('dateFrom', dateFrom);
        qs.set('dateTo', dateTo);
      }
      const data = await erpApiFetch<{ report: ProfitAndLossReport }>(
        `/api/reports/profit-loss?${qs.toString()}`
      );
      setReport(data.report);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load Profit & Loss report.'
      );
      setReport(null);
    } finally {
      setLoading(false);
    }
  }, [preset, dateFrom, dateTo]);

  useEffect(() => {
    if (preset === 'CUSTOM' && (!dateFrom || !dateTo)) return;
    void fetchReport();
  }, [fetchReport, preset, dateFrom, dateTo]);

  const handleSaveSnapshot = async () => {
    if (!report) return;
    setNoticeMsg('');
    try {
      const res = await erpApiFetch<{ savedReport: { reportNumber: string } }>(
        '/api/reports/profit-loss/save-snapshot',
        {
          method: 'POST',
          body: JSON.stringify({
            preset,
            dateFrom: report.dateFrom,
            dateTo: report.dateTo,
          }),
        }
      );
      setNoticeMsg(
        `Saved permanent P&L snapshot ${res.savedReport.reportNumber} to Report History.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save snapshot.');
    }
  };

  if (errorMsg && !report) {
    return (
      <div className="rounded-xl border border-rose-300 bg-rose-50 p-6 text-sm font-medium text-rose-800">
        {errorMsg}
      </div>
    );
  }

  const s = report?.summary;
  const prev = report?.previousPeriod;

  const activeRows =
    activeView === 'PRODUCT'
      ? report?.byProduct || []
      : activeView === 'BRAND'
      ? report?.byBrand || []
      : report?.byCategory || [];

  const timeRows =
    activeView === 'DAILY'
      ? report?.byDaily || []
      : activeView === 'WEEKLY'
      ? report?.byWeekly || []
      : report?.byMonthly || [];

  const topChartRows = (report?.byProduct || []).slice(0, 6);
  const maxChartSales = Math.max(
    1,
    ...topChartRows.map((r) => Math.max(r.netSales, Math.abs(r.grossProfit)))
  );

  return (
    <div className="space-y-4">
      {/* Header & Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-slate-700" />
            Profit & Loss Report
          </h2>
          <p className="text-xs text-slate-500">
            {report
              ? `Period: ${report.dateFrom} to ${report.dateTo} · FY ${report.financialYear}`
              : 'Loading period summary...'}
          </p>
        </div>
        {report && (
          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <button
              type="button"
              onClick={() => void handleSaveSnapshot()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <BookmarkCheck className="h-3.5 w-3.5" /> Save to History
            </button>
            <button
              type="button"
              onClick={() => exportProfitAndLossExcel(report)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
            </button>
            <button
              type="button"
              onClick={() => exportProfitAndLossPdf(report)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
          </div>
        )}
      </div>

      {/* Period Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
        {PRESETS.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => setPreset(p.key)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              preset === p.key
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {p.label}
          </button>
        ))}
        {preset === 'CUSTOM' && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
            <span className="text-xs text-slate-500">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
            />
          </div>
        )}
        <button
          type="button"
          onClick={() => void fetchReport()}
          className="ml-auto rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-50"
          title="Recalculate"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Honest Disclaimer Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
        <div>
          <strong>Estimated Operational Profit & Loss:</strong> Calculated strictly from approved sales, weighted-average Stock Inward costs (not double-expensing stock inward cash outlays), and Approved Business Expenses. <strong>BUSY Enterprises 21</strong> remains official GST & statutory accounting.
          {s && s.pendingOrRejectedExpensesExcluded > 0 && (
            <span className="ml-1">
              ({formatInr(s.pendingOrRejectedExpensesExcluded)} in pending/rejected expenses excluded.)
            </span>
          )}
        </div>
      </div>

      {noticeMsg && (
        <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {noticeMsg}
        </div>
      )}

      {s && prev && (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Net Sales Value
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatInr(s.netSalesValue)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {s.ordersCount} orders · {s.netUnitsSold} units ({prev.salesChangePct >= 0 ? '+' : ''}
                {prev.salesChangePct}% vs prev)
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Cost of Goods Sold
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatInr(s.costOfGoodsSold)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Weighted Avg Cost Basis
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Gross Profit
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-700">
                {formatInr(s.grossProfit)}
              </div>
              <div className="mt-1 text-[11px] font-semibold text-emerald-700">
                {s.grossMarginPercent.toFixed(2)}% Gross Margin
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Approved Expenses
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-rose-700">
                {formatInr(s.approvedBusinessExpenses)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Excluded pending: {formatInr(s.pendingOrRejectedExpensesExcluded)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Est. Net Profit
              </div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  s.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {formatInr(s.netProfit)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                {s.netMarginPercent.toFixed(2)}% Net Margin ({prev.netProfitChangePct >= 0 ? '+' : ''}
                {prev.netProfitChangePct}% vs prev)
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Inventory Valuation
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                {formatInr(s.currentInventoryValuation)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">
                Returns/Disc: {formatInr(s.salesReturnsAndDiscounts)}
              </div>
            </div>
          </div>

          {/* Visual Sales vs Gross Profit Bar Comparison */}
          {topChartRows.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
                Top Products — Net Sales vs Gross Profit
              </h3>
              <div className="space-y-2.5">
                {topChartRows.map((r) => (
                  <div key={r.key} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800 truncate pr-2">
                        {r.label}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        Sales {formatInr(r.netSales)} · GP {formatInr(r.grossProfit)} (
                        {r.marginPercent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded bg-slate-100 overflow-hidden flex">
                      <div
                        className="bg-slate-800 h-full"
                        style={{
                          width: `${Math.min(100, (r.netSales / maxChartSales) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Breakdown Tabs */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
              {(
                [
                  ['PRODUCT', 'Product-wise'],
                  ['BRAND', 'Brand-wise'],
                  ['CATEGORY', 'Category-wise'],
                  ['DAILY', 'Daily P&L'],
                  ['WEEKLY', 'Weekly P&L'],
                  ['MONTHLY', 'Monthly P&L'],
                  ['EXPENSES', 'Approved Expenses'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveView(key)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    activeView === key
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {(activeView === 'PRODUCT' ||
              activeView === 'BRAND' ||
              activeView === 'CATEGORY') && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Name</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Qty</th>
                      <th className="px-3 py-2 font-semibold text-right">Gross Sales</th>
                      <th className="px-3 py-2 font-semibold text-right">Returns/Disc</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Sales</th>
                      <th className="px-3 py-2 font-semibold text-right">Avg Cost</th>
                      <th className="px-3 py-2 font-semibold text-right">COGS</th>
                      <th className="px-3 py-2 font-semibold text-right">Gross Profit</th>
                      <th className="px-3 py-2 font-semibold text-right">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {activeRows.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="py-8 text-center text-slate-500">
                          No billed/dispatched sales recorded in this date range.
                        </td>
                      </tr>
                    ) : (
                      activeRows.map((row) => (
                        <tr key={row.key} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {row.label}
                            {row.subLabel && (
                              <div className="text-[11px] text-slate-500">{row.subLabel}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {row.netSoldQty}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatInr(row.grossSales)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-700">
                            {formatInr(row.discountsAndReturns)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums">
                            {formatInr(row.netSales)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-600">
                            {formatInr(row.avgPurchaseCost)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatInr(row.cogs)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono font-bold tabular-nums ${
                              row.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {formatInr(row.grossProfit)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {row.marginPercent.toFixed(1)}%
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {(activeView === 'DAILY' ||
              activeView === 'WEEKLY' ||
              activeView === 'MONTHLY') && (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Period</th>
                      <th className="px-3 py-2 font-semibold text-right">Orders</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Sales</th>
                      <th className="px-3 py-2 font-semibold text-right">COGS</th>
                      <th className="px-3 py-2 font-semibold text-right">Gross Profit</th>
                      <th className="px-3 py-2 font-semibold text-right">Expenses</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Profit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {timeRows.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          No timeline activity in this date range.
                        </td>
                      </tr>
                    ) : (
                      timeRows.map((tr) => (
                        <tr key={tr.periodKey}>
                          <td className="px-3 py-2 font-semibold text-slate-900">
                            {tr.label}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {tr.ordersCount}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatInr(tr.netSales)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {formatInr(tr.cogs)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700">
                            {formatInr(tr.grossProfit)}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums text-rose-700">
                            {formatInr(tr.approvedExpenses)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-mono font-bold tabular-nums ${
                              tr.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {formatInr(tr.netProfit)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeView === 'EXPENSES' && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Expense Category</th>
                      <th className="px-3 py-2 font-semibold text-right">Count</th>
                      <th className="px-3 py-2 font-semibold text-right">Approved Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {report.expenseByCategory.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="py-8 text-center text-slate-500">
                          No approved expenses recorded in this date range.
                        </td>
                      </tr>
                    ) : (
                      report.expenseByCategory.map((ex) => (
                        <tr key={ex.category}>
                          <td className="px-3 py-2 font-medium text-slate-900">
                            {ex.category}
                          </td>
                          <td className="px-3 py-2 text-right font-mono tabular-nums">
                            {ex.count}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-rose-700">
                            {formatInr(ex.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
