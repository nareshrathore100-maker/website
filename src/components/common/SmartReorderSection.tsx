import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Sparkles, CheckCircle2, AlertTriangle, ShoppingBag } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Product, ReorderSuggestionCategory, ReorderSuggestionItem, Retailer } from '../../types';

interface SmartReorderSectionProps {
  retailer: Retailer;
  mode: 'RETAILER' | 'SALESMAN';
  canViewRates?: boolean;
  isOrderLocked?: boolean;
  onAddReorderItems: (items: Array<{ product: Product; cartons: number; pieces: number }>) => void;
  onInspectProduct?: (product: Product) => void;
}

const CATEGORY_TABS: { key: 'ALL' | ReorderSuggestionCategory; labelEn: string; labelHi: string }[] = [
  { key: 'ALL', labelEn: 'All Suggestions', labelHi: 'सभी सुझाव' },
  { key: 'LAST_7_DAYS', labelEn: '7 Days', labelHi: '7 दिन' },
  { key: 'LAST_15_DAYS', labelEn: '15 Days', labelHi: '15 दिन' },
  { key: 'LAST_30_DAYS', labelEn: '30 Days', labelHi: '30 दिन' },
  { key: 'FREQUENTLY_ORDERED', labelEn: 'Frequently Bought', labelHi: 'अक्सर खरीदे' },
  { key: 'LONG_TIME_NOT_ORDERED', labelEn: 'Not Ordered Recently', labelHi: 'लंबे समय से बाकी' },
  { key: 'REDUCED_QUANTITY', labelEn: 'Reduced Qty', labelHi: 'कम मात्रा हुई' },
  { key: 'MISSED_REGULAR_ITEM', labelEn: 'Missed Regular', labelHi: 'नियमित छूटा माल' },
];

export const SmartReorderSection: React.FC<SmartReorderSectionProps> = ({
  retailer,
  mode,
  canViewRates = false,
  isOrderLocked = false,
  onAddReorderItems,
  onInspectProduct,
}) => {
  const { products, language, fetchReorderSuggestions } = useApp();
  const isHindi = language === 'hi';

  const [suggestions, setSuggestions] = useState<ReorderSuggestionItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ReorderSuggestionCategory>('ALL');
  const [selectedQty, setSelectedQty] = useState<Record<string, { selected: boolean; cartons: number; pieces: number }>>({});
  const [showReview, setShowReview] = useState(false);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchReorderSuggestions(retailer.id)
      .then((rows) => {
        if (!mounted) return;
        setSuggestions(rows);
        const init: Record<string, { selected: boolean; cartons: number; pieces: number }> = {};
        rows.forEach((r) => {
          init[r.productId] = {
            selected: true,
            cartons: r.lastCartons,
            pieces: r.lastPieces,
          };
        });
        setSelectedQty(init);
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, [retailer.id, fetchReorderSuggestions]);

  // Only show ACTIVE available products using live catalog
  const activeProductMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => {
      if (!p.availability || p.availability === 'AVAILABLE') {
        map.set(p.id, p);
      }
    });
    return map;
  }, [products]);

  const filtered = useMemo(() => {
    return suggestions.filter((s) => {
      if (!activeProductMap.has(s.productId)) return false;
      if (categoryFilter !== 'ALL' && s.category !== categoryFilter) return false;
      return true;
    });
  }, [suggestions, activeProductMap, categoryFilter]);

  const selectedList = useMemo(() => {
    const rows: Array<{ product: Product; cartons: number; pieces: number; item: ReorderSuggestionItem }> = [];
    filtered.forEach((s) => {
      const prod = activeProductMap.get(s.productId);
      const q = selectedQty[s.productId];
      if (!prod || !q || !q.selected) return;
      if (q.cartons > 0 || q.pieces > 0) {
        rows.push({ product: prod, cartons: q.cartons, pieces: q.pieces, item: s });
      }
    });
    return rows;
  }, [filtered, activeProductMap, selectedQty]);

  const handleConfirmSelected = () => {
    if (selectedList.length === 0 || isOrderLocked) return;
    onAddReorderItems(selectedList.map((r) => ({ product: r.product, cartons: r.cartons, pieces: r.pieces })));
    setShowReview(false);
    setAddedBanner(
      isHindi
        ? `${selectedList.length} उत्पाद आपकी ऑर्डर सूची में जोड़ दिए गए हैं।`
        : `${selectedList.length} items loaded into your order for final review.`
    );
    setTimeout(() => setAddedBanner(null), 4000);
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-5 text-xs text-slate-500">
        {isHindi ? 'स्मार्ट रीऑर्डर सुझाव लोड हो रहे हैं...' : 'Loading smart reorder suggestions...'}
      </div>
    );
  }

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-3.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <RefreshCw className="w-4 h-4 text-slate-700" />
            <span>{isHindi ? 'स्मार्ट रीऑर्डर सुझाव (Smart Reorder Assistant)' : 'Smart Reorder Suggestions'}</span>
          </h3>
          <p className="text-slate-500 mt-0.5">
            {isHindi
              ? 'केवल वर्तमान सक्रिय उत्पाद और लाइव स्कीम लागू। सबमिट करने से पहले समीक्षा करें।'
              : 'Live active products & current schemes only. Review quantities before placing order.'}
          </p>
        </div>

        {selectedList.length > 0 && (
          <button
            type="button"
            disabled={isOrderLocked}
            onClick={() => setShowReview(true)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {isHindi
                ? `समीक्षा कर जोड़ें (${selectedList.length})`
                : `Review & Load (${selectedList.length})`}
            </span>
          </button>
        )}
      </div>

      {addedBanner && (
        <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{addedBanner}</span>
        </div>
      )}

      {isOrderLocked && (
        <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 font-medium flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{isHindi ? 'ऑर्डर बुकिंग फिलहाल प्रतिबंधित है।' : 'Order booking is currently restricted for this shop.'}</span>
        </div>
      )}

      {/* Segmented Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {CATEGORY_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setCategoryFilter(t.key)}
            className={`px-2.5 py-1.5 rounded-lg font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition ${
              categoryFilter === t.key
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {isHindi ? t.labelHi : t.labelEn}
          </button>
        ))}
      </div>

      {/* Suggestions List */}
      {filtered.length === 0 ? (
        <p className="text-slate-500 py-4 text-center">
          {isHindi ? 'इस श्रेणी में कोई रीऑर्डर सुझाव नहीं है।' : 'No suggestions in this category.'}
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {filtered.map((s) => {
            const prod = activeProductMap.get(s.productId)!;
            const q = selectedQty[s.productId] || {
              selected: true,
              cartons: s.lastCartons,
              pieces: s.lastPieces,
            };
            return (
              <div
                key={`${s.category}-${s.productId}`}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={q.selected}
                      onChange={(e) =>
                        setSelectedQty((p) => ({
                          ...p,
                          [s.productId]: { ...q, selected: e.target.checked },
                        }))
                      }
                      className="mt-1"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{s.productName}</p>
                      <p className="text-[11px] text-slate-500">
                        {s.company || prod.company} · Last ordered {s.daysSinceLastOrder}d ago · {s.orderCount} orders
                      </p>
                    </div>
                  </label>
                  {canViewRates && (
                    <span className="font-mono font-bold text-slate-800 tabular-nums shrink-0">
                      ₹{s.currentRate}/{prod.unit}
                    </span>
                  )}
                </div>

                <p className="text-[11px] text-slate-700 font-medium">
                  {isHindi ? s.reasonHi : s.reasonEn}
                </p>

                {s.activeSchemeTitle && (
                  <p className="text-[11px] text-amber-800 font-semibold flex items-center gap-1">
                    <Sparkles className="w-3 h-3 shrink-0" />
                    <span>Active Offer: {s.activeSchemeTitle}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200">
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1 text-slate-600">
                      <span>Ctn:</span>
                      <input
                        type="number"
                        min={0}
                        value={q.cartons}
                        onChange={(e) =>
                          setSelectedQty((p) => ({
                            ...p,
                            [s.productId]: { ...q, cartons: Math.max(0, Number(e.target.value)) },
                          }))
                        }
                        className="w-12 px-1.5 py-1 rounded border border-slate-300 bg-white font-mono font-bold tabular-nums"
                      />
                    </label>
                    <label className="flex items-center gap-1 text-slate-600">
                      <span>Pcs:</span>
                      <input
                        type="number"
                        min={0}
                        value={q.pieces}
                        onChange={(e) =>
                          setSelectedQty((p) => ({
                            ...p,
                            [s.productId]: { ...q, pieces: Math.max(0, Number(e.target.value)) },
                          }))
                        }
                        className="w-12 px-1.5 py-1 rounded border border-slate-300 bg-white font-mono font-bold tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {onInspectProduct && (
                      <button
                        type="button"
                        onClick={() => onInspectProduct(prod)}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
                      >
                        View
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isOrderLocked || (q.cartons === 0 && q.pieces === 0)}
                      onClick={() => {
                        onAddReorderItems([{ product: prod, cartons: q.cartons, pieces: q.pieces }]);
                        setAddedBanner(`${prod.name} added to order.`);
                        setTimeout(() => setAddedBanner(null), 2500);
                      }}
                      className="px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white font-semibold cursor-pointer"
                    >
                      {isHindi ? 'फिर से जोड़ें' : 'Add Again'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Review Selected Before Loading Confirmation Modal */}
      {showReview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-lg bg-white rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-900 text-white">
              <h4 className="font-bold text-sm">
                {isHindi ? 'रीऑर्डर समीक्षा (Review Before Adding)' : 'Review Reorder Items'}
              </h4>
              <button type="button" onClick={() => setShowReview(false)} className="cursor-pointer">
                ✕
              </button>
            </div>
            <div className="p-4 max-h-80 overflow-y-auto divide-y divide-slate-100">
              {selectedList.map((row) => (
                <div key={row.product.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{row.product.name}</p>
                    <p className="text-slate-500">
                      {row.item.activeSchemeTitle ? `Scheme: ${row.item.activeSchemeTitle}` : row.product.company}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums font-bold text-slate-900">
                    {row.cartons} Ctn + {row.pieces} {row.product.unit}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowReview(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 font-semibold cursor-pointer"
              >
                {isHindi ? 'बदलें' : 'Back'}
              </button>
              <button
                type="button"
                onClick={handleConfirmSelected}
                className="px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold cursor-pointer"
              >
                {mode === 'RETAILER'
                  ? isHindi
                    ? 'कार्ट में जोड़ें'
                    : 'Confirm & Load to Cart'
                  : isHindi
                  ? 'ऑर्डर फॉर्म में जोड़ें'
                  : 'Load into Order Form'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
