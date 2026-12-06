import React from 'react';

interface TableSkeletonProps {
  rows?: number;
  cards?: number;
}

export const TableSkeleton: React.FC<TableSkeletonProps> = ({ rows = 5, cards = 0 }) => {
  if (cards > 0) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: cards }).map((_, idx) => (
          <div
            key={idx}
            className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-2.5"
          >
            <div className="h-3 w-24 rounded erp-skeleton" />
            <div className="h-7 w-28 rounded erp-skeleton" />
            <div className="h-2.5 w-36 rounded erp-skeleton" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl p-4 space-y-3">
      <div className="h-4 w-48 rounded erp-skeleton" />
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-3 items-center py-2 border-t border-[var(--erp-border)]">
            <div className="col-span-3 h-3.5 rounded erp-skeleton" />
            <div className="col-span-4 h-3.5 rounded erp-skeleton" />
            <div className="col-span-3 h-3.5 rounded erp-skeleton" />
            <div className="col-span-2 h-6 rounded-lg erp-skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
};
