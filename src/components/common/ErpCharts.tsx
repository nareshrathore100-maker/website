import React, { useMemo, useState } from 'react';
import { Order, User } from '../../types';

export type SparkCardTone = 'navy' | 'teal' | 'gold' | 'ocean' | 'surface';

interface SparkKpiCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: SparkCardTone;
  sparkData?: number[];
  onClick?: () => void;
}

export const SparkKpiCard: React.FC<SparkKpiCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  tone = 'surface',
  sparkData,
  onClick,
}) => {
  const toneStyles: Record<SparkCardTone, { box: string; title: string; val: string; sub: string; stroke: string }> = {
    navy: {
      box: 'bg-gradient-to-br from-[#142B3B] to-[#203F52] text-white border-[#203F52]',
      title: 'text-[#C8D8E2]',
      val: 'text-white',
      sub: 'text-[#E5B86B]',
      stroke: '#13A89E',
    },
    teal: {
      box: 'bg-gradient-to-br from-[#0F8C84] to-[#13A89E] text-white border-[#13A89E]',
      title: 'text-teal-50',
      val: 'text-white',
      sub: 'text-[#FFF4DA]',
      stroke: '#E5B86B',
    },
    gold: {
      box: 'bg-gradient-to-br from-[#C89B4D] to-[#E5B86B] text-[#142B3B] border-[#D9AA5D]',
      title: 'text-[#24323A] font-semibold',
      val: 'text-[#142B3B]',
      sub: 'text-[#142B3B]/80 font-semibold',
      stroke: '#142B3B',
    },
    ocean: {
      box: 'bg-gradient-to-br from-[#203F52] to-[#142B3B] text-white border-[#2A5168]',
      title: 'text-[#C8D8E2]',
      val: 'text-white',
      sub: 'text-[#7EE6DE]',
      stroke: '#E5B86B',
    },
    surface: {
      box: 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)] hover:border-[var(--erp-teal)]',
      title: 'text-[var(--erp-muted)]',
      val: 'text-[var(--erp-text)]',
      sub: 'text-[var(--erp-muted)]',
      stroke: '#13A89E',
    },
  };

  const st = toneStyles[tone];
  const points = useMemo(() => {
    const arr = sparkData && sparkData.length >= 2 ? sparkData : [3, 5, 4, 7, 6, 8];
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const range = Math.max(max - min, 1);
    return arr
      .map((v, idx) => {
        const x = Math.round((idx / (arr.length - 1)) * 64);
        const y = Math.round(22 - ((v - min) / range) * 18);
        return `${x},${y}`;
      })
      .join(' ');
  }, [sparkData]);

  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={`w-full text-left rounded-[14px] border p-3.5 sm:p-4 shadow-xs transition-all duration-150 ${
        onClick ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md' : ''
      } ${st.box}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <p className={`text-[11px] sm:text-xs font-medium truncate ${st.title}`}>{title}</p>
          <p className={`text-xl sm:text-2xl font-bold font-mono tabular-nums mt-1 leading-tight ${st.val}`}>
            {value}
          </p>
          {subtitle && <p className={`text-[11px] mt-1 truncate ${st.sub}`}>{subtitle}</p>}
        </div>
        <div className="flex flex-col items-end justify-between shrink-0 gap-1.5">
          {icon && (
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                tone === 'surface'
                  ? 'bg-[#142B3B]/8 text-[#142B3B] dark:bg-white/10 dark:text-[#13A89E]'
                  : tone === 'gold'
                  ? 'bg-[#142B3B]/12 text-[#142B3B]'
                  : 'bg-white/12 text-white'
              }`}
            >
              {icon}
            </div>
          )}
          <svg width="64" height="24" viewBox="0 0 64 24" className="opacity-85 overflow-visible" aria-hidden="true">
            <polyline
              fill="none"
              stroke={st.stroke}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={points}
            />
          </svg>
        </div>
      </div>
    </Tag>
  );
};

interface OrderTrendSvgChartProps {
  orders: Order[];
  days?: 7 | 14 | 30;
  onChangeDays?: (d: 7 | 14 | 30) => void;
}

export const OrderTrendSvgChart: React.FC<OrderTrendSvgChartProps> = ({
  orders,
  days = 7,
  onChangeDays,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const series = useMemo(() => {
    const out: Array<{ label: string; iso: string; total: number; delivered: number }> = [];
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const dayOrders = orders.filter((o) => o.status !== 'CANCELLED' && (o.createdAt || '').slice(0, 10) === iso);
      const deliveredCount = dayOrders.filter((o) => o.status === 'DELIVERED').length;
      out.push({
        label:
          days <= 7
            ? d.toLocaleDateString('en-IN', { weekday: 'short' })
            : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        iso,
        total: dayOrders.length,
        delivered: deliveredCount,
      });
    }
    return out;
  }, [orders, days]);

  const maxVal = Math.max(...series.map((s) => Math.max(s.total, s.delivered)), 4);
  const w = 520;
  const h = 190;
  const padL = 34;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const coord = (idx: number, val: number) => {
    const x = padL + (series.length > 1 ? (idx / (series.length - 1)) * plotW : plotW / 2);
    const y = padT + plotH - (val / maxVal) * plotH;
    return { x, y };
  };

  const totalLine = series.map((s, idx) => {
    const c = coord(idx, s.total);
    return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
  });
  const delivLine = series.map((s, idx) => {
    const c = coord(idx, s.delivered);
    return `${c.x.toFixed(1)},${c.y.toFixed(1)}`;
  });
  const totalArea = `${padL},${padT + plotH} ${totalLine.join(' ')} ${(padL + plotW).toFixed(1)},${padT + plotH}`;

  const activePoint = hoverIdx !== null ? series[hoverIdx] : null;

  return (
    <div className="mi-card p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[var(--erp-text)]">Order Trend Overview</h3>
          <p className="text-[11px] text-[var(--erp-muted)]">
            {activePoint
              ? `${activePoint.iso}: ${activePoint.total} booked · ${activePoint.delivered} delivered`
              : 'Live total orders vs delivered orders from database'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 text-[11px] font-medium text-[var(--erp-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#13A89E]" /> Total Orders
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#E5B86B]" /> Delivered
            </span>
          </div>
          {onChangeDays && (
            <div className="inline-flex rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-0.5 text-[11px] font-semibold">
              {([7, 14, 30] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onChangeDays(d)}
                  className={`px-2.5 py-1 rounded-md cursor-pointer transition ${
                    days === d
                      ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                      : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="w-full overflow-hidden">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-44 sm:h-48 select-none">
          <defs>
            <linearGradient id="miTealFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#13A89E" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#13A89E" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const y = padT + plotH * (1 - ratio);
            const tick = Math.round(maxVal * ratio);
            return (
              <g key={ratio}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="var(--erp-border)" strokeDasharray="3 3" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9.5" fill="var(--erp-muted)" className="font-mono">
                  {tick}
                </text>
              </g>
            );
          })}

          <polygon points={totalArea} fill="url(#miTealFill)" />
          <polyline fill="none" stroke="#13A89E" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" points={totalLine.join(' ')} />
          <polyline fill="none" stroke="#E5B86B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" points={delivLine.join(' ')} />

          {series.map((s, idx) => {
            const cTotal = coord(idx, s.total);
            const cDel = coord(idx, s.delivered);
            const showLabel = days <= 7 || idx % Math.ceil(days / 7) === 0 || idx === series.length - 1;
            return (
              <g
                key={s.iso}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                <rect x={cTotal.x - 10} y={padT} width={20} height={plotH} fill="transparent" />
                {hoverIdx === idx && (
                  <line x1={cTotal.x} y1={padT} x2={cTotal.x} y2={padT + plotH} stroke="#13A89E" strokeOpacity="0.4" />
                )}
                <circle cx={cTotal.x} cy={cTotal.y} r={hoverIdx === idx ? 4.5 : 3} fill="#13A89E" stroke="#fff" strokeWidth="1.5" />
                <circle cx={cDel.x} cy={cDel.y} r={hoverIdx === idx ? 4 : 2.5} fill="#E5B86B" stroke="#fff" strokeWidth="1.2" />
                {showLabel && (
                  <text x={cTotal.x} y={h - 8} textAnchor="middle" fontSize="9.5" fill="var(--erp-muted)">
                    {s.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

interface OrderStatusDonutChartProps {
  orders: Order[];
}

export const OrderStatusDonutChart: React.FC<OrderStatusDonutChartProps> = ({ orders }) => {
  const activeOrders = useMemo(() => orders.filter((o) => o.status !== 'CANCELLED'), [orders]);

  const segments = useMemo(() => {
    const newCount = activeOrders.filter((o) =>
      ['PENDING_APPROVAL', 'APPROVED', 'PENDING_PACKING'].includes(o.status)
    ).length;
    const packingCount = activeOrders.filter((o) =>
      ['PACKING_IN_PROGRESS', 'PACKED', 'PENDING_BILLING', 'PACKING_CORRECTION_PENDING'].includes(o.status)
    ).length;
    const invoicedCount = activeOrders.filter((o) =>
      ['BILLED_DISPATCHED', 'DELIVERY_SCHEDULED', 'OUT_FOR_DELIVERY'].includes(o.status)
    ).length;
    const deliveredCount = activeOrders.filter((o) =>
      ['DELIVERED', 'PARTIALLY_DELIVERED'].includes(o.status)
    ).length;
    return [
      { label: 'New / Pending', count: newCount, color: '#13A89E' },
      { label: 'Packing / Ready', count: packingCount, color: '#E5B86B' },
      { label: 'Invoiced / Transit', count: invoicedCount, color: '#203F52' },
      { label: 'Delivered', count: deliveredCount, color: '#21966F' },
    ];
  }, [activeOrders]);

  const total = Math.max(activeOrders.length, 1);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let cumulativePct = 0;

  return (
    <div className="mi-card p-4 sm:p-5 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-[var(--erp-text)]">Order Status Distribution</h3>
        <p className="text-[11px] text-[var(--erp-muted)]">Real-time order pipeline breakdown</p>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 120 120" className="w-32 h-32 -rotate-90">
            <circle cx="60" cy="60" r={radius} fill="none" stroke="var(--erp-surface-2)" strokeWidth="16" />
            {segments.map((seg) => {
              const pct = seg.count / total;
              const dash = pct * circumference;
              const offset = -cumulativePct * circumference;
              cumulativePct += pct;
              if (seg.count === 0) return null;
              return (
                <circle
                  key={seg.label}
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth="16"
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xl font-bold font-mono tabular-nums text-[var(--erp-text)]">
              {activeOrders.length}
            </span>
            <span className="text-[10px] text-[var(--erp-muted)] font-medium">Total Orders</span>
          </div>
        </div>

        <div className="flex-1 w-full space-y-2.5 text-xs">
          {segments.map((seg) => {
            const pct = activeOrders.length > 0 ? Math.round((seg.count / activeOrders.length) * 100) : 0;
            return (
              <div key={seg.label} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: seg.color }} />
                  <span className="text-[var(--erp-text)] font-medium truncate">{seg.label}</span>
                </div>
                <span className="font-mono tabular-nums font-bold text-[var(--erp-text)] shrink-0">
                  {seg.count} <span className="text-[11px] font-normal text-[var(--erp-muted)]">({pct}%)</span>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface PhotoVsManualChartProps {
  orders: Order[];
  users?: User[];
}

export const PhotoVsManualChart: React.FC<PhotoVsManualChartProps> = ({ orders, users = [] }) => {
  const activeOrders = useMemo(() => orders.filter((o) => o.status !== 'CANCELLED'), [orders]);
  const photoCount = activeOrders.filter((o) => o.orderMode === 'PHOTO').length;
  const selfCount = activeOrders.filter((o) => o.orderMode !== 'PHOTO' && o.placedByRole === 'RETAILER').length;
  const manualCount = activeOrders.filter((o) => o.orderMode !== 'PHOTO' && o.placedByRole !== 'RETAILER').length;
  const total = Math.max(activeOrders.length, 1);

  const topSalesmen = useMemo(() => {
    const counts = new Map<string, { name: string; count: number }>();
    activeOrders.forEach((o) => {
      if (!o.salesmanId || o.salesmanId === 'u-retailer') return;
      const u = users.find((x) => x.id === o.salesmanId);
      const name = u?.name || o.salesmanName || 'Salesman';
      const prev = counts.get(o.salesmanId);
      counts.set(o.salesmanId, { name, count: (prev?.count || 0) + 1 });
    });
    return Array.from(counts.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [activeOrders, users]);

  return (
    <div className="mi-card p-4 sm:p-5 space-y-4">
      <div>
        <h3 className="text-sm font-bold text-[var(--erp-text)]">Order Channels &amp; Top Salesmen</h3>
        <p className="text-[11px] text-[var(--erp-muted)]">Photo orders vs manual booking &amp; field leaderboard</p>
      </div>

      <div className="space-y-2 text-xs">
        {[
          { label: 'Salesman Photo Orders', count: photoCount, color: '#13A89E' },
          { label: 'Manual / Direct Orders', count: manualCount, color: '#142B3B' },
          { label: 'Shopkeeper Self Orders', count: selfCount, color: '#E5B86B' },
        ].map((row) => (
          <div key={row.label} className="space-y-1">
            <div className="flex justify-between font-medium">
              <span className="text-[var(--erp-text)]">{row.label}</span>
              <span className="font-mono tabular-nums font-bold">{row.count}</span>
            </div>
            <div className="h-2 rounded-full bg-[var(--erp-surface-2)] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{ width: `${Math.round((row.count / total) * 100)}%`, backgroundColor: row.color }}
              />
            </div>
          </div>
        ))}
      </div>

      {topSalesmen.length > 0 && (
        <div className="pt-3 border-t border-[var(--erp-border)] space-y-2 text-xs">
          <p className="text-[11px] font-bold text-[var(--erp-muted)]">Top Salesmen (Real Bookings)</p>
          {topSalesmen.map((s, idx) => (
            <div key={s.name} className="flex items-center justify-between gap-2 py-1">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 rounded-md text-[10px] font-bold flex items-center justify-center shrink-0 ${
                    idx === 0
                      ? 'bg-[#E5B86B] text-[#142B3B]'
                      : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="font-medium text-[var(--erp-text)] truncate">{s.name}</span>
              </div>
              <span className="font-mono tabular-nums font-bold text-[#13A89E] shrink-0">{s.count} orders</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
