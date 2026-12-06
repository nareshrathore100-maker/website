import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, RefreshCw, Store } from 'lucide-react';
import { useApp } from '../../context/AppContext';

interface MarketPlanData {
  date: string;
  todaysVillages: {
    id: string;
    name: string;
    scheduleType: string;
    routePriority: number;
    assignedShopIds: string[];
  }[];
  allAssignedVillages?: {
    id: string;
    name: string;
    scheduleType: string;
  }[];
  counters: {
    assignedVillagesToday: number;
    assignedShopsToday: number;
    shopsVisited: number;
    shopsRemaining: number;
    ordersReceived: number;
    noOrderVisits: number;
    shopClosed: number;
    rescheduled: number;
    pendingVisit: number;
    progressPercent: number;
  };
  shops: {
    retailerId: string;
    shopName: string;
    ownerName?: string;
    village: string;
    phone: string;
    visitStatus: string;
    lastVisitDate?: string;
    ordersTodayCount?: number;
  }[];
}

interface SalesmanMarketPlanCardProps {
  onOpenShop: (retailerId: string) => void;
}

export const SalesmanMarketPlanCard: React.FC<SalesmanMarketPlanCardProps> = ({ onOpenShop }) => {
  const { fetchSalesmanMarketPlan, orders, shopVisits, salesmanCollectionEntries } = useApp();
  const [plan, setPlan] = useState<MarketPlanData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<'ALL' | 'PENDING' | 'VISITED'>('ALL');

  const load = async () => {
    setLoading(true);
    const data = await fetchSalesmanMarketPlan();
    if (data && data.counters) {
      setPlan(data as unknown as MarketPlanData);
    }
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, [orders.length, shopVisits.length, salesmanCollectionEntries.length]);

  if (loading && !plan) {
    return (
      <div className="mi-card p-4 text-xs text-[var(--erp-muted)]">
        आज का मार्केट प्लान लोड हो रहा है...
      </div>
    );
  }

  if (!plan) return null;

  const pct = plan.counters.progressPercent;
  const villagesToShow =
    plan.todaysVillages && plan.todaysVillages.length > 0
      ? plan.todaysVillages
      : plan.allAssignedVillages || [];

  const visibleShops = plan.shops.filter(s => {
    if (filterMode === 'PENDING') return s.visitStatus === 'PENDING' || s.visitStatus === 'NOT_VISITED';
    if (filterMode === 'VISITED') return s.visitStatus !== 'PENDING' && s.visitStatus !== 'NOT_VISITED';
    return true;
  });

  return (
    <div className="mi-card p-4 sm:p-5 space-y-3.5 text-xs text-[var(--erp-text)] mi-animate-in">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-sm text-[var(--erp-text)] flex items-center gap-1.5">
            <MapPin className="w-4 h-4 text-[#13A89E]" />
            <span>Today&apos;s Market Plan — {plan.date}</span>
          </h3>
          <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
            Assigned Villages:{' '}
            {villagesToShow.length > 0
              ? villagesToShow.map(v => `${v.name} (${v.scheduleType})`).join(' · ')
              : 'All Assigned Route Shops'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono font-bold text-[var(--erp-text)] tabular-nums">
            Progress: {plan.counters.shopsVisited} / {plan.counters.assignedShopsToday} Shops ({pct}%)
          </span>
          <button
            type="button"
            onClick={load}
            className="mi-btn-outline p-1.5 whitespace-nowrap shrink-0"
            title="Refresh Market Plan"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Live Progress Bar */}
      <div className="h-2.5 bg-[var(--erp-surface-2)] rounded-full overflow-hidden">
        <div
          className={`h-full transition-all duration-300 rounded-full ${pct === 100 ? 'bg-[#21966F]' : 'bg-[#13A89E]'}`}
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Live Status Counters */}
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono tabular-nums text-[11px]">
        <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
          <span className="text-[10px] text-[var(--erp-muted)] font-sans block">Not Visited</span>
          <strong className="text-[#B88428] dark:text-[#E5B86B] text-sm">{plan.counters.pendingVisit}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
          <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-sans block">Order Received</span>
          <strong className="text-emerald-800 dark:text-emerald-200 text-sm">{plan.counters.ordersReceived}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25">
          <span className="text-[10px] text-[#0F8C84] dark:text-[#7EE6DE] font-sans block">Visited Total</span>
          <strong className="text-[#142B3B] dark:text-[#7EE6DE] text-sm">{plan.counters.shopsVisited}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
          <span className="text-[10px] text-[var(--erp-muted)] font-sans block">No Order / Nil</span>
          <strong className="text-[var(--erp-text)] text-sm">{plan.counters.noOrderVisits}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25">
          <span className="text-[10px] text-rose-700 dark:text-rose-300 font-sans block">Shop Closed</span>
          <strong className="text-rose-800 dark:text-rose-200 text-sm">{plan.counters.shopClosed}</strong>
        </div>
        <div className="p-2.5 rounded-xl bg-[#E5B86B]/18 border border-[#E5B86B]/40">
          <span className="text-[10px] text-[#8E6114] dark:text-[#E5B86B] font-sans block">Rescheduled</span>
          <strong className="text-[#142B3B] dark:text-[#E5B86B] text-sm">{plan.counters.rescheduled}</strong>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex gap-1 p-1 bg-[var(--erp-surface-2)] border border-[var(--erp-border)] rounded-xl font-semibold">
          {(
            [
              ['ALL', `All (${plan.shops.length})`],
              ['PENDING', `Unvisited (${plan.counters.shopsRemaining})`],
              ['VISITED', `Completed (${plan.counters.shopsVisited})`],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterMode(k)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition ${
                filterMode === k
                  ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                  : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      {visibleShops.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-56 overflow-y-auto pr-1">
          {visibleShops.map(s => {
            const done = s.visitStatus !== 'PENDING' && s.visitStatus !== 'NOT_VISITED';
            return (
              <button
                key={s.retailerId}
                type="button"
                onClick={() => onOpenShop(s.retailerId)}
                className={`p-3 rounded-xl border text-left transition flex items-center justify-between gap-2 cursor-pointer ${
                  done
                    ? 'bg-emerald-500/8 border-emerald-500/25 hover:border-emerald-500/50'
                    : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] hover:border-[#13A89E]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold text-[var(--erp-text)] truncate flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 shrink-0 text-[#13A89E]" />
                    <span className="truncate">{s.shopName}</span>
                  </div>
                  <div className="text-[11px] text-[var(--erp-muted)] truncate mt-0.5">
                    {s.village} · {s.visitStatus.replace(/_/g, ' ')}
                  </div>
                </div>
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-[#21966F] shrink-0" />
                ) : (
                  <span className="px-2 py-0.5 rounded-md bg-[#E5B86B] text-[#142B3B] font-bold text-[10px] shrink-0 whitespace-nowrap">
                    Visit
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
