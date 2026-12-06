import React, { useState, useEffect, useRef } from 'react';
import { Search, X, ArrowRight, Package, ShoppingCart, Store, Users, CreditCard, Calendar } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { GlobalSearchResult } from '../../types';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (result: GlobalSearchResult) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const { searchGlobal, language } = useApp();
  const isHindi = language === 'hi';
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    if (!query.trim()) {
      setResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      const res = await searchGlobal(query);
      setResults(res);
      setLoading(false);
    }, 180);
    return () => clearTimeout(timer);
  }, [query, isOpen, searchGlobal]);

  if (!isOpen) return null;

  const iconFor = (type: GlobalSearchResult['type']) => {
    switch (type) {
      case 'PRODUCT':
        return <Package className="w-4 h-4 text-blue-600" />;
      case 'ORDER':
        return <ShoppingCart className="w-4 h-4 text-amber-600" />;
      case 'RETAILER':
        return <Store className="w-4 h-4 text-emerald-600" />;
      case 'USER':
        return <Users className="w-4 h-4 text-indigo-600" />;
      case 'PAYMENT':
        return <CreditCard className="w-4 h-4 text-teal-600" />;
      default:
        return <Calendar className="w-4 h-4 text-slate-600" />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] bg-slate-950/60 backdrop-blur-xs flex items-start justify-center pt-16 p-4"
      onClick={onClose}
    >
      <div
        className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--erp-border)]">
          <Search className="w-4 h-4 text-[var(--erp-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isHindi
                ? 'ऑर्डर, इनवॉइस, दुकान, प्रोडक्ट, या कर्मचारी खोजें... (RBAC सुरक्षित)'
                : 'Search orders, BUSY invoices, shops, products, staff, payments...'
            }
            className="flex-1 bg-transparent text-sm text-[var(--erp-text)] placeholder:text-[var(--erp-muted)] outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[11px] font-bold text-[var(--erp-muted)] hover:text-[var(--erp-text)] px-1.5 py-0.5 cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-[var(--erp-surface-2)] text-[var(--erp-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-[var(--erp-border)]">
          {!query.trim() && (
            <div className="p-6 text-center text-xs text-[var(--erp-muted)]">
              Type an Order Number (e.g., ORD-2026), Shop Name, Product Code, or Employee Name. Results follow your active role permissions automatically.
            </div>
          )}

          {loading && query.trim() && (
            <div className="p-4 space-y-2">
              <div className="h-10 rounded-xl erp-skeleton" />
              <div className="h-10 rounded-xl erp-skeleton" />
            </div>
          )}

          {!loading && query.trim() && results.length === 0 && (
            <div className="p-8 text-center text-xs text-[var(--erp-muted)]">
              No matching records found within your permitted ERP modules for "{query}".
            </div>
          )}

          {!loading &&
            results.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate?.(item);
                  onClose();
                }}
                className="w-full px-4 py-3 text-left hover:bg-[var(--erp-surface-2)] flex items-center justify-between gap-3 transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-center shrink-0">
                    {iconFor(item.type)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[var(--erp-text)] truncate">{item.title}</p>
                    <p className="text-[11px] text-[var(--erp-muted)] truncate">
                      {item.type} · {item.subtitle}
                      {item.meta ? ` · ${item.meta}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.status && (
                    <span className="text-[10px] font-mono font-bold text-[var(--erp-muted)]">
                      {item.status}
                    </span>
                  )}
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
                </div>
              </button>
            ))}
        </div>
      </div>
    </div>
  );
};
