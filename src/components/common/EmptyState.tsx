import React from 'react';
import { Inbox } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}) => {
  return (
    <div className="bg-[var(--erp-surface)] border border-dashed border-[var(--erp-border)] rounded-2xl p-8 text-center flex flex-col items-center justify-center">
      <div className="w-14 h-14 rounded-2xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-center text-[var(--erp-muted)] mb-3">
        {icon || <Inbox className="w-7 h-7" />}
      </div>
      <h4 className="text-sm font-bold text-[var(--erp-text)]">{title}</h4>
      {description && (
        <p className="text-xs text-[var(--erp-muted)] mt-1 max-w-md">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 rounded-xl bg-[var(--erp-primary)] text-white text-xs font-bold hover:opacity-95 cursor-pointer whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
