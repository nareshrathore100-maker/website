import React, { useMemo, useState } from 'react';
import {
  LayoutGrid,
  SlidersHorizontal,
  Layers,
  Tag,
  List,
  Sparkles,
  Search,
  Check,
  ShieldCheck,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import type { Product, ProductDisplayPatternSettings } from '../../types';

export const DEFAULT_PRODUCT_DISPLAY_PATTERN: ProductDisplayPatternSettings = {
  layout: 'BRAND_WISE',
  columnsDesktop: 4,
  columnsTablet: 2,
  columnsMobile: 1,
  maxProducts: 40,
  imageRatio: '1:1',
  cardStyle: 'ELEVATED',
  sectionHeading: 'Monika Industries & Partner Brands',
  sectionHeadingHi: 'मोनिका इंडस्ट्रीज एवं प्रमुख FMCG ब्रांड्स',
  sortBy: 'COMPANY_WISE',
  selectedProductIds: [],
  showCategoryFilter: true,
  showBrandFilter: true,
  showProductCode: true,
  showBrandBadge: true,
  showAvailabilityBadge: true,
};

interface ProductDisplayPatternEditorProps {
  value?: ProductDisplayPatternSettings;
  onChange: (next: ProductDisplayPatternSettings) => void;
  products: Product[];
  disabled?: boolean;
}

const LAYOUT_CHOICES: Array<{
  id: ProductDisplayPatternSettings['layout'];
  label: string;
  desc: string;
}> = [
  { id: 'BRAND_WISE', label: 'Company / Brand Rows', desc: 'Horizontal sliding rows grouped by company' },
  { id: 'GRID', label: 'Responsive Grid', desc: 'Uniform multi-column product showcase grid' },
  { id: 'HORIZONTAL_SLIDER', label: 'Horizontal Strip', desc: 'Single continuous snap-scroll product strip' },
  { id: 'CAROUSEL', label: 'Featured Carousel', desc: 'Interactive arrow-guided showcase slider' },
  { id: 'CATEGORY_WISE', label: 'Category-Wise Sections', desc: 'Sections grouped by Oil, Ghee, Spices, Cups' },
  { id: 'FEATURED_CARDS', label: 'Hero Showcase Cards', desc: 'Highlighted large visual cards for key SKUs' },
  { id: 'COMPACT_LIST', label: 'Compact B2B List', desc: 'High-density quick-scan distributor list' },
];

export const ProductDisplayPatternEditor: React.FC<ProductDisplayPatternEditorProps> = ({
  value,
  onChange,
  products,
  disabled = false,
}) => {
  const [prodSearch, setProdSearch] = useState('');

  const pattern: ProductDisplayPatternSettings = useMemo(
    () => ({
      ...DEFAULT_PRODUCT_DISPLAY_PATTERN,
      ...(value || {}),
    }),
    [value]
  );

  const patch = (updates: Partial<ProductDisplayPatternSettings>) => {
    if (disabled) return;
    onChange({ ...pattern, ...updates });
  };

  const activeProducts = useMemo(
    () => products.filter((p) => !p.isArchived && p.availability !== 'HIDDEN_FROM_SHOPKEEPER'),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    if (!q) return activeProducts.slice(0, 60);
    return activeProducts
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.company || '').toLowerCase().includes(q) ||
          (p.productCode || '').toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      )
      .slice(0, 60);
  }, [activeProducts, prodSearch]);

  const selectedIds = pattern.selectedProductIds || [];

  const toggleProductSelect = (id: string) => {
    if (disabled) return;
    const exists = selectedIds.includes(id);
    const next = exists ? selectedIds.filter((x) => x !== id) : [...selectedIds, id];
    patch({ selectedProductIds: next });
  };

  const moveSelected = (id: string, delta: -1 | 1) => {
    if (disabled) return;
    const idx = selectedIds.indexOf(id);
    const target = idx + delta;
    if (idx === -1 || target < 0 || target >= selectedIds.length) return;
    const copy = [...selectedIds];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    patch({ selectedProductIds: copy });
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="p-3 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[var(--erp-text)] font-semibold">
          <ShieldCheck className="w-4 h-4 text-[#13A89E] shrink-0" />
          <span>Public Showcase Pattern — Zero prices, dealer rates, or margins are exposed on the public website.</span>
        </div>
        <span className="font-mono text-[11px] font-bold text-[#13A89E]">
          Active Layout: {pattern.layout}
        </span>
      </div>

      {/* Layout Mode */}
      <div>
        <label className="block font-bold text-[var(--erp-text)] mb-2 flex items-center gap-1.5">
          <LayoutGrid className="w-3.5 h-3.5 text-[#13A89E]" />
          1. Showcase Layout Mode
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {LAYOUT_CHOICES.map((opt) => {
            const active = pattern.layout === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={disabled}
                onClick={() => patch({ layout: opt.id })}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer disabled:opacity-60 ${
                  active
                    ? 'border-[#13A89E] bg-[#13A89E]/10 ring-1 ring-[#13A89E]/30'
                    : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] hover:border-[#13A89E]/50'
                }`}
              >
                <div className="font-bold text-[var(--erp-text)] flex items-center justify-between">
                  <span>{opt.label}</span>
                  {active && <Check className="w-3.5 h-3.5 text-[#13A89E]" />}
                </div>
                <p className="text-[11px] text-[var(--erp-muted)] mt-0.5 leading-snug">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Headings */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[var(--erp-border)] pt-3">
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Catalog Section Heading (English)</label>
          <input
            type="text"
            disabled={disabled}
            value={pattern.sectionHeading || ''}
            onChange={(e) => patch({ sectionHeading: e.target.value })}
            placeholder="Monika Industries & Partner Brands"
            className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Catalog Section Heading (Hindi)</label>
          <input
            type="text"
            disabled={disabled}
            value={pattern.sectionHeadingHi || ''}
            onChange={(e) => patch({ sectionHeadingHi: e.target.value })}
            placeholder="मोनिका इंडस्ट्रीज एवं प्रमुख FMCG ब्रांड्स"
            className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          />
        </div>
      </div>

      {/* Responsive Columns & Card Styling */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 border-t border-[var(--erp-border)] pt-3">
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Desktop Cols</label>
          <select
            disabled={disabled}
            value={pattern.columnsDesktop}
            onChange={(e) => patch({ columnsDesktop: Number(e.target.value) as ProductDisplayPatternSettings['columnsDesktop'] })}
            className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            {[2, 3, 4, 5, 6].map((c) => (
              <option key={c} value={c}>{c} Cols</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Tablet Cols</label>
          <select
            disabled={disabled}
            value={pattern.columnsTablet}
            onChange={(e) => patch({ columnsTablet: Number(e.target.value) as ProductDisplayPatternSettings['columnsTablet'] })}
            className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value={2}>2 Cols</option>
            <option value={3}>3 Cols</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Mobile Cols</label>
          <select
            disabled={disabled}
            value={pattern.columnsMobile}
            onChange={(e) => patch({ columnsMobile: Number(e.target.value) as ProductDisplayPatternSettings['columnsMobile'] })}
            className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value={1}>1 Col</option>
            <option value={2}>2 Cols</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Image Ratio</label>
          <select
            disabled={disabled}
            value={pattern.imageRatio}
            onChange={(e) => patch({ imageRatio: e.target.value as ProductDisplayPatternSettings['imageRatio'] })}
            className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value="1:1">1:1 Square</option>
            <option value="4:3">4:3 Standard</option>
            <option value="16:9">16:9 Wide</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Card Style</label>
          <select
            disabled={disabled}
            value={pattern.cardStyle}
            onChange={(e) => patch({ cardStyle: e.target.value as ProductDisplayPatternSettings['cardStyle'] })}
            className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          >
            <option value="ELEVATED">Elevated</option>
            <option value="BORDERED">Bordered</option>
            <option value="SHADOWED">Shadowed</option>
            <option value="MINIMAL">Minimal</option>
            <option value="COMPACT">Compact</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Max SKUs</label>
          <input
            type="number"
            min={4}
            max={200}
            disabled={disabled}
            value={pattern.maxProducts || 40}
            onChange={(e) => patch({ maxProducts: Math.max(4, Math.min(200, Number(e.target.value) || 40)) })}
            className="w-full px-2 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] tabular-nums"
          />
        </div>
      </div>

      {/* Sort & Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[var(--erp-border)] pt-3 items-start">
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1 flex items-center gap-1">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#13A89E]" />
            Sort &amp; Curated Order
          </label>
          <select
            disabled={disabled}
            value={pattern.sortBy}
            onChange={(e) => patch({ sortBy: e.target.value as ProductDisplayPatternSettings['sortBy'] })}
            className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold"
          >
            <option value="COMPANY_WISE">Company / Brand Priority Order</option>
            <option value="DISPLAY_ORDER">Default ERP Display Sequence</option>
            <option value="NEWEST">Newest Arrivals First</option>
            <option value="POPULAR">Top Moving SKUs</option>
            <option value="MANUAL">Manual Curated Selection</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
          {[
            { key: 'showCategoryFilter', label: 'Category Tabs' },
            { key: 'showBrandFilter', label: 'Brand / Company Filter' },
            { key: 'showBrandBadge', label: 'Brand Tag' },
            { key: 'showProductCode', label: 'SKU Code' },
            { key: 'showAvailabilityBadge', label: 'Orderable Badge' },
          ].map((chk) => (
            <label key={chk.key} className="inline-flex items-center gap-1.5 font-semibold text-[var(--erp-text)] cursor-pointer">
              <input
                type="checkbox"
                disabled={disabled}
                checked={pattern[chk.key as keyof ProductDisplayPatternSettings] !== false}
                onChange={(e) => patch({ [chk.key]: e.target.checked } as Partial<ProductDisplayPatternSettings>)}
              />
              <span>{chk.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Curated Product Picker */}
      <div className="border-t border-[var(--erp-border)] pt-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#E5B86B]" />
            <span>
              Curated / Featured SKUs ({selectedIds.length === 0 ? 'All Active Products' : `${selectedIds.length} Selected`})
            </span>
          </div>
          <div className="flex items-center gap-2">
            {selectedIds.length > 0 && !disabled && (
              <button
                type="button"
                onClick={() => patch({ selectedProductIds: [] })}
                className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Reset (Show All)
              </button>
            )}
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={prodSearch}
            onChange={(e) => setProdSearch(e.target.value)}
            placeholder="Filter SKUs by name, code or brand..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)]"
          />
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap gap-1.5 p-2 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
            {selectedIds.map((id, idx) => {
              const p = products.find((x) => x.id === id);
              if (!p) return null;
              return (
                <div
                  key={id}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#142B3B] text-white text-[11px]"
                >
                  <span className="truncate max-w-[140px]">{idx + 1}. {p.name}</span>
                  {!disabled && (
                    <>
                      <button type="button" onClick={() => moveSelected(id, -1)} className="opacity-75 hover:opacity-100 cursor-pointer" title="Move Up">
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => moveSelected(id, 1)} className="opacity-75 hover:opacity-100 cursor-pointer" title="Move Down">
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button type="button" onClick={() => toggleProductSelect(id)} className="text-rose-300 hover:text-rose-100 ml-0.5 cursor-pointer" title="Remove">
                        ×
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 p-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
          {filteredProducts.map((p) => {
            const checked = selectedIds.includes(p.id);
            return (
              <label
                key={p.id}
                className={`flex items-center gap-2 p-1.5 rounded-lg border cursor-pointer transition ${
                  checked
                    ? 'border-[#13A89E] bg-[#13A89E]/10'
                    : 'border-transparent hover:border-[var(--erp-border)] bg-[var(--erp-surface)]'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={checked}
                  onChange={() => toggleProductSelect(p.id)}
                />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[var(--erp-text)] truncate">{p.name}</div>
                  <div className="text-[10px] text-[var(--erp-muted)] truncate flex items-center gap-1.5">
                    <Tag className="w-2.5 h-2.5 shrink-0" />
                    <span>{p.company || 'Monika Industries'}</span>
                    {p.productCode && <span className="font-mono">· {p.productCode}</span>}
                  </div>
                </div>
              </label>
            );
          })}
          {filteredProducts.length === 0 && (
            <div className="col-span-full py-4 text-center text-[var(--erp-muted)]">
              <Layers className="w-5 h-5 mx-auto mb-1 opacity-40" />
              <List className="hidden" />
              No matching active products.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
