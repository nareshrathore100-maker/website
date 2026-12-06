import React, { useMemo, useState, useEffect } from 'react';
import {
  Search,
  X,
  Heart,
  Sparkles,
  ScanBarcode,
  AlertTriangle,
  Eye,
  Plus,
  Minus,
  History,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Product, Retailer } from '../../types';
import { getProductFlags } from '../../utils/productVisibility';
import { SafeImage } from './SafeImage';

interface SmartCatalogExplorerProps {
  mode: 'RETAILER' | 'SALESMAN';
  retailer?: Retailer;
  qtyInputs: Record<string, { cartons: number; pieces: number }>;
  onChangeQty: (productId: string, cartons: number, pieces: number) => void;
  onAddSingleToCart?: (product: Product) => void;
  canViewRates?: boolean;
  isOrderLocked?: boolean;
  initialCompany?: string;
  initialSearch?: string;
  onSelectCompanyExternal?: (company: string) => void;
  headerAction?: React.ReactNode;
}

function editDistance(a: string, b: string): number {
  const s1 = a.toLowerCase();
  const s2 = b.toLowerCase();
  if (Math.abs(s1.length - s2.length) > 3) return 99;
  const dp: number[][] = Array.from({ length: s1.length + 1 }, () => Array(s2.length + 1).fill(0));
  for (let i = 0; i <= s1.length; i++) dp[i][0] = i;
  for (let j = 0; j <= s2.length; j++) dp[0][j] = j;
  for (let i = 1; i <= s1.length; i++) {
    for (let j = 1; j <= s2.length; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[s1.length][s2.length];
}

export const SmartCatalogExplorer: React.FC<SmartCatalogExplorerProps> = ({
  mode,
  retailer,
  qtyInputs,
  onChangeQty,
  onAddSingleToCart,
  canViewRates = false,
  isOrderLocked = false,
  initialCompany = 'ALL',
  initialSearch = '',
  onSelectCompanyExternal,
  headerAction,
}) => {
  const {
    products,
    schemes,
    orders,
    companyDisplaySettings,
    shopkeeperRestrictions,
    language,
    toggleFavouriteProduct,
    recordProductView,
    productViews,
    effectiveProductVisibility,
    currentUser,
  } = useApp();

  const isHindi = language === 'hi';
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCompany, setSelectedCompany] = useState(initialCompany || 'ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [quickCodeInput, setQuickCodeInput] = useState('');
  const [quickCodeFeedback, setQuickCodeFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);

  const recentStorageKey = `monika_recent_search_${retailer?.id || mode}`;
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(recentStorageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (initialCompany && initialCompany !== selectedCompany) {
      setSelectedCompany(initialCompany);
    }
  }, [initialCompany]);

  useEffect(() => {
    if (initialSearch) setSearchQuery(initialSearch);
  }, [initialSearch]);

  const activeRestrictions = useMemo(() => {
    if (!retailer) return [];
    const today = new Date().toISOString().slice(0, 10);
    return shopkeeperRestrictions.filter(
      (r) =>
        r.retailerId === retailer.id &&
        r.isActive &&
        (r.restrictionType !== 'TEMPORARY' || !r.expiryDate || r.expiryDate >= today)
    );
  }, [shopkeeperRestrictions, retailer]);

  const globalOrderDisabled = activeRestrictions.some((r) =>
    ['ORDER_BOOKING', 'NEW_ORDER_TEMP', 'ACCOUNT_RESTRICTED'].includes(r.rightKey)
  );

  const getProductRestriction = (p: Product): string | null => {
    for (const r of activeRestrictions) {
      if (
        r.rightKey === 'SPECIFIC_COMPANY' &&
        p.company &&
        (r.affectedCompanies || []).some((c) => c.toLowerCase() === p.company?.toLowerCase())
      ) {
        return r.reason;
      }
      if (
        r.rightKey === 'SPECIFIC_PRODUCT' &&
        (r.affectedProductIds || []).includes(p.id)
      ) {
        return r.reason;
      }
    }
    return null;
  };

  // Ordered visible companies from Admin Company Display Settings + fallback from products
  const companyEntries = useMemo(() => {
    const productCompanies = Array.from(
      new Set(products.filter((p) => p.company && p.availability !== 'HIDDEN_FROM_SHOPKEEPER').map((p) => p.company!))
    );
    const configured = [...companyDisplaySettings]
      .filter((c) => c.isVisible)
      .sort((a, b) => a.displayOrder - b.displayOrder);

    const seen = new Set(configured.map((c) => c.companyName.toLowerCase()));
    const merged = configured.map((c) => ({
      name: c.companyName,
      displayName: c.displayName || c.companyName,
      hindiName: c.hindiName || c.companyName,
      logoText: c.logoText || c.companyName.slice(0, 2).toUpperCase(),
      logoUrl: c.logoUrl,
      accentColor: c.accentColor || '#0f172a',
    }));

    productCompanies.forEach((pc) => {
      if (!seen.has(pc.toLowerCase())) {
        merged.push({
          name: pc,
          displayName: pc,
          hindiName: pc,
          logoText: pc.slice(0, 2).toUpperCase(),
          logoUrl: undefined,
          accentColor: '#334155',
        });
      }
    });
    return merged;
  }, [companyDisplaySettings, products]);

  const activeCompanyMeta = useMemo(
    () =>
      selectedCompany === 'ALL'
        ? null
        : companyEntries.find((c) => c.name.toLowerCase() === selectedCompany.toLowerCase()) || null,
    [companyEntries, selectedCompany]
  );

  const companySchemes = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return schemes.filter(
      (s) =>
        s.isActive &&
        (!s.endDate || s.endDate >= today) &&
        (selectedCompany === 'ALL' || (s.company || '').toLowerCase() === selectedCompany.toLowerCase())
    );
  }, [schemes, selectedCompany]);

  // Popular searches computed from real orders & productViews
  const popularTerms = useMemo(() => {
    const freq: Record<string, number> = {};
    orders.forEach((o) =>
      o.items.forEach((it) => {
        const key = it.productName.split(' ')[0];
        if (key && key.length > 2) freq[key] = (freq[key] || 0) + 1;
      })
    );
    productViews.forEach((v) => {
      const pName = products.find((pr) => pr.id === v.productId)?.name || '';
      const firstWord = pName.split(' ')[0];
      if (firstWord && firstWord.length > 2) freq[firstWord] = (freq[firstWord] || 0) + 1;
    });
    const top = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([w]) => w);
    return top.length > 0 ? top : ['Fortune', 'Paper Cup', 'Britannia', 'Everest', 'Parle'];
  }, [orders, productViews, products]);

  const saveSearchHistory = (term: string) => {
    const t = term.trim();
    if (t.length < 2) return;
    setRecentSearches((prev) => {
      const next = [t, ...prev.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 6);
      try {
        localStorage.setItem(recentStorageKey, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const visibleCatalog = useMemo(() => {
    return products.filter((p) => {
      if (mode === 'RETAILER' && p.availability === 'HIDDEN_FROM_SHOPKEEPER') return false;
      const matchesCompany =
        selectedCompany === 'ALL' ||
        (p.company || '').toLowerCase() === selectedCompany.toLowerCase();
      const matchesCategory = categoryFilter === 'ALL' || p.category === categoryFilter;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesCompany && matchesCategory;
      const hit =
        p.name.toLowerCase().includes(q) ||
        (p.hindiName || '').toLowerCase().includes(q) ||
        (p.company || '').toLowerCase().includes(q) ||
        (p.brand || '').toLowerCase().includes(q) ||
        (p.productCode || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.variant || '').toLowerCase().includes(q);
      return matchesCompany && matchesCategory && hit;
    });
  }, [products, mode, selectedCompany, categoryFilter, searchQuery]);

  // Typo-tolerant fuzzy suggestion if exact search returns 0
  const fuzzySuggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q || q.length < 3 || visibleCatalog.length > 0) return [];
    const scored: { label: string; score: number }[] = [];
    products.forEach((p) => {
      if (mode === 'RETAILER' && p.availability === 'HIDDEN_FROM_SHOPKEEPER') return;
      const tokens = [...p.name.split(/\s+/), p.company || ''].filter((t) => t.length >= 3);
      for (const tok of tokens) {
        const dist = editDistance(q, tok);
        if (dist <= 2) {
          scored.push({ label: tok, score: dist });
        }
      }
    });
    const dedup = Array.from(new Set(scored.sort((a, b) => a.score - b.score).map((s) => s.label)));
    return dedup.slice(0, 4);
  }, [searchQuery, visibleCatalog.length, products, mode]);

  const handleQuickCodeAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const code = quickCodeInput.trim().toLowerCase();
    if (!code) return;
    const match = products.find(
      (p) =>
        (p.availability !== 'HIDDEN_FROM_SHOPKEEPER' || mode === 'SALESMAN') &&
        ((p.productCode || '').toLowerCase() === code ||
          (p.barcode || '').toLowerCase() === code ||
          p.id.toLowerCase() === code)
    );
    if (!match) {
      setQuickCodeFeedback({ ok: false, msg: `Code/Barcode "${quickCodeInput}" not found.` });
      return;
    }
    if (match.availability && match.availability !== 'AVAILABLE') {
      setQuickCodeFeedback({ ok: false, msg: `${match.name} is currently unavailable.` });
      return;
    }
    if (getProductRestriction(match) || globalOrderDisabled || isOrderLocked) {
      setQuickCodeFeedback({ ok: false, msg: `Ordering restricted for ${match.name}.` });
      return;
    }
    const cur = qtyInputs[match.id] || { cartons: 0, pieces: 0 };
    onChangeQty(match.id, cur.cartons + 1, cur.pieces);
    if (onAddSingleToCart && mode === 'RETAILER') {
      onAddSingleToCart(match);
    }
    setQuickCodeInput('');
    setQuickCodeFeedback({ ok: true, msg: `+1 Carton added: ${match.name}` });
    setTimeout(() => setQuickCodeFeedback(null), 3500);
  };

  const handleSelectCompany = (comp: string) => {
    setSelectedCompany(comp);
    if (onSelectCompanyExternal) onSelectCompanyExternal(comp);
  };

  const handleInspect = (prod: Product) => {
    setInspectedProduct(prod);
    recordProductView(prod.id, retailer?.id);
  };

  return (
    <div className="space-y-4">
      {/* Compact Sticky Search + Quick Code Bar (Respects <= 15% mobile viewport height) */}
      <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-xl p-2.5 sm:p-3 space-y-2 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onBlur={() => saveSearchHistory(searchQuery)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveSearchHistory(searchQuery);
              }}
              placeholder={
                isHindi
                  ? 'प्रोडक्ट, कंपनी, कोड या बारकोड खोजें...'
                  : 'Search product, company, SKU code or barcode...'
              }
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-300 text-xs focus:outline-hidden focus:border-slate-900"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <form onSubmit={handleQuickCodeAdd} className="hidden sm:flex items-center gap-1.5">
            <div className="relative">
              <ScanBarcode className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              <input
                type="text"
                value={quickCodeInput}
                onChange={(e) => setQuickCodeInput(e.target.value)}
                placeholder="Quick Code / Barcode"
                className="w-40 pl-8 pr-2 py-2 rounded-lg border border-slate-300 text-xs font-mono"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              +1 Ctn
            </button>
          </form>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium"
          >
            <option value="ALL">{isHindi ? 'सभी श्रेणियाँ' : 'All Categories'}</option>
            <option value="CONFECTIONERY">Biscuits & Paper Cups</option>
            <option value="SPICES">Spices & Masalas</option>
            <option value="BEVERAGES">Beverages & Tea</option>
            <option value="EDIBLE_OIL">Edible Oil</option>
            <option value="GHEE">Desi Ghee</option>
            <option value="GRAINS">Noodles, Salt & Grains</option>
          </select>

          {headerAction}
        </div>

        {/* Company Quick Navigation Horizontal Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
          <button
            type="button"
            onClick={() => handleSelectCompany('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border transition cursor-pointer ${
              selectedCompany === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {isHindi ? 'सभी कंपनियाँ' : 'All Companies'}
          </button>
          {companyEntries.map((comp) => {
            const isActive = selectedCompany.toLowerCase() === comp.name.toLowerCase();
            return (
              <button
                key={comp.name}
                type="button"
                onClick={() => handleSelectCompany(isActive ? 'ALL' : comp.name)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border flex items-center gap-1.5 transition cursor-pointer ${
                  isActive
                    ? 'text-white border-transparent'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
                style={isActive ? { backgroundColor: comp.accentColor } : undefined}
              >
                <span
                  className="w-4 h-4 rounded text-[9px] font-bold flex items-center justify-center shrink-0 text-white"
                  style={{ backgroundColor: comp.accentColor }}
                >
                  {comp.logoText}
                </span>
                <span>{isHindi && comp.hindiName ? comp.hindiName : comp.displayName}</span>
              </button>
            );
          })}
        </div>

        {quickCodeFeedback && (
          <p
            className={`text-[11px] font-semibold ${
              quickCodeFeedback.ok ? 'text-emerald-700' : 'text-rose-700'
            }`}
          >
            {quickCodeFeedback.msg}
          </p>
        )}
      </div>

      {/* Recent & Popular Search Suggestions */}
      {!searchQuery && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 px-1">
          {recentSearches.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                <History className="w-3.5 h-3.5" /> {isHindi ? 'हाल की खोज:' : 'Recent:'}
              </span>
              {recentSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setSearchQuery(term)}
                  className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
              <TrendingUp className="w-3.5 h-3.5" /> {isHindi ? 'लोकप्रिय:' : 'Popular:'}
            </span>
            {popularTerms.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setSearchQuery(term)}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 font-medium cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Selected Company Header & Active Schemes */}
      {activeCompanyMeta && (
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg text-white font-bold text-sm flex items-center justify-center shrink-0"
              style={{ backgroundColor: activeCompanyMeta.accentColor }}
            >
              {activeCompanyMeta.logoText}
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {activeCompanyMeta.displayName}{' '}
                {activeCompanyMeta.hindiName !== activeCompanyMeta.displayName && (
                  <span className="text-slate-500 font-normal">· {activeCompanyMeta.hindiName}</span>
                )}
              </h3>
              <p className="text-xs text-slate-500 tabular-nums">
                {visibleCatalog.length} products available · {companySchemes.length} active schemes
              </p>
            </div>
          </div>
          {companySchemes.length > 0 && (
            <div className="flex flex-wrap gap-2 text-xs">
              {companySchemes.slice(0, 2).map((s) => (
                <div
                  key={s.id}
                  className="px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900"
                >
                  <span className="font-bold">{s.title}</span>
                  <span className="text-amber-700 ml-1">· Till {s.endDate}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Fuzzy Typo Suggestions */}
      {visibleCatalog.length === 0 && (
        <div className="bg-white rounded-xl border border-slate-200 p-8 text-center space-y-2 text-xs">
          <p className="font-semibold text-slate-700">
            {isHindi
              ? `"${searchQuery}" से मिलता कोई उत्पाद नहीं मिला।`
              : `No products matched "${searchQuery}".`}
          </p>
          {fuzzySuggestions.length > 0 && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <span className="text-slate-500">{isHindi ? 'क्या आपका आशय यह था:' : 'Did you mean:'}</span>
              {fuzzySuggestions.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => setSearchQuery(sug)}
                  className="px-3 py-1 rounded-lg bg-slate-900 text-white font-semibold cursor-pointer"
                >
                  {sug}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              handleSelectCompany('ALL');
              setCategoryFilter('ALL');
            }}
            className="px-3 py-1.5 rounded-lg border border-slate-300 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {isHindi ? 'सभी फ़िल्टर हटाएँ' : 'Reset Filters'}
          </button>
        </div>
      )}

      {/* Products Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {visibleCatalog.map((prod) => {
          const isFav = (retailer?.favouriteProductIds || []).includes(prod.id);
          const isUnavailable = prod.availability && prod.availability !== 'AVAILABLE';
          const prodRestriction = getProductRestriction(prod);
          const blocked = Boolean(prodRestriction) || globalOrderDisabled || isOrderLocked;
          const qtyVal = qtyInputs[prod.id] || { cartons: 0, pieces: 0 };
          const totalUnits = qtyVal.cartons * (prod.casePack || 1) + qtyVal.pieces;
          const relatedScheme = schemes.find(
            (s) =>
              s.isActive &&
              (Boolean(s.productIds?.includes(prod.id)) ||
                (s.company && prod.company && s.company.toLowerCase() === prod.company.toLowerCase()))
          );

          return (
            <div
              key={prod.id}
              className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => handleInspect(prod)}
                  className="shrink-0 cursor-pointer"
                >
                  <SafeImage
                    src={prod.imageUrl}
                    alt={prod.name}
                    company={prod.company}
                    className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                  />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="truncate">
                      {prod.company}
                      {prod.brand && prod.brand !== prod.company ? ` · ${prod.brand}` : ''}
                      {prod.isNewLaunch ? ' · New Launch' : ''}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleInspect(prod)}
                        title="View Product Details"
                        className="p-1 text-slate-400 hover:text-slate-800 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {mode === 'RETAILER' && retailer && (
                        <button
                          type="button"
                          onClick={() => toggleFavouriteProduct(retailer.id, prod.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                          title="Favourite"
                        >
                          <Heart className={`w-4 h-4 ${isFav ? 'fill-rose-600 text-rose-600' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleInspect(prod)}
                    className="text-left cursor-pointer hover:underline"
                  >
                    <h4 className="text-sm font-bold text-slate-900 leading-snug">{prod.name}</h4>
                  </button>
                  <p className="text-xs text-slate-500">
                    {prod.hindiName}
                    {getProductFlags(effectiveProductVisibility, prod).showSkuCode && prod.productCode ? ` · ${prod.productCode}` : ''}
                  </p>
                  {relatedScheme && getProductFlags(effectiveProductVisibility, prod).showSchemeBenefit && (
                    <p className="text-[11px] font-semibold text-amber-800 mt-1 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span className="truncate">{relatedScheme.title}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between tabular-nums">
                <span className="text-slate-700 font-semibold">
                  {getProductFlags(effectiveProductVisibility, prod).showCartonQuantity
                    ? `1 Carton = ${prod.casePack} ${prod.unit}`
                    : prod.unit}
                  {currentUser.role !== 'RETAILER' &&
                    getProductFlags(effectiveProductVisibility, prod).showAvailableQuantity &&
                    prod.stockCases !== undefined && (
                      <span className="ml-2 text-emerald-700">· Stock: {prod.stockCases} ctn</span>
                    )}
                </span>
                <span className="text-slate-500">
                  {prod.packingDetails || ''}
                </span>
              </div>

              {isUnavailable ? (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
                  {isHindi ? 'फिलहाल उपलब्ध नहीं है' : 'Currently Unavailable'} —{' '}
                  {prod.unavailableReason || 'Temporarily out of stock'}
                </div>
              ) : prodRestriction ? (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium flex items-start gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{prodRestriction}</span>
                </div>
              ) : (
                <div className="space-y-2 pt-1 border-t border-slate-100 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between border border-slate-300 rounded-lg px-2 py-1">
                      <span className="text-slate-500">Ctn</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onChangeQty(prod.id, Math.max(0, qtyVal.cartons - 1), qtyVal.pieces)}
                          className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={qtyVal.cartons}
                          onChange={(e) => onChangeQty(prod.id, Math.max(0, Number(e.target.value)), qtyVal.pieces)}
                          className="w-10 text-center font-bold tabular-nums focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => onChangeQty(prod.id, qtyVal.cartons + 1, qtyVal.pieces)}
                          className="w-6 h-6 rounded bg-slate-900 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border border-slate-300 rounded-lg px-2 py-1">
                      <span className="text-slate-500">{prod.unit}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onChangeQty(prod.id, qtyVal.cartons, Math.max(0, qtyVal.pieces - 1))}
                          className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={qtyVal.pieces}
                          onChange={(e) => onChangeQty(prod.id, qtyVal.cartons, Math.max(0, Number(e.target.value)))}
                          className="w-10 text-center font-bold tabular-nums focus:outline-hidden"
                        />
                        <button
                          type="button"
                          onClick={() => onChangeQty(prod.id, qtyVal.cartons, qtyVal.pieces + 1)}
                          className="w-6 h-6 rounded bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {mode === 'RETAILER' && onAddSingleToCart && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-600 tabular-nums">
                        Total: <strong className="text-slate-900">{totalUnits} {prod.unit}</strong>
                      </span>
                      <button
                        type="button"
                        disabled={totalUnits === 0 || blocked}
                        onClick={() => onAddSingleToCart(prod)}
                        className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold disabled:opacity-40 cursor-pointer whitespace-nowrap"
                      >
                        {blocked ? 'Restricted' : '+ Add to Cart'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Product Detail Inspection Modal (tracks productViews) */}
      {inspectedProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 overflow-hidden text-xs">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-sm text-slate-900">{inspectedProduct.name}</h3>
              <button
                type="button"
                onClick={() => setInspectedProduct(null)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <SafeImage
                src={inspectedProduct.imageUrl}
                alt={inspectedProduct.name}
                company={inspectedProduct.company}
                className="w-full h-44 rounded-lg object-cover border border-slate-200"
              />
              <div className="space-y-1">
                <p className="text-slate-500">
                  {inspectedProduct.company} · {inspectedProduct.category}
                  {inspectedProduct.productCode ? ` · Code: ${inspectedProduct.productCode}` : ''}
                  {inspectedProduct.barcode ? ` · Barcode: ${inspectedProduct.barcode}` : ''}
                </p>
                <p className="font-semibold text-slate-800">{inspectedProduct.hindiName}</p>
                {inspectedProduct.description && (
                  <p className="text-slate-600">{inspectedProduct.description}</p>
                )}
                <p className="font-semibold text-slate-900 pt-1 tabular-nums">
                  Packing: 1 Carton = {inspectedProduct.casePack} {inspectedProduct.unit}
                  {inspectedProduct.packingDetails ? ` · ${inspectedProduct.packingDetails}` : ''}
                </p>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setInspectedProduct(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
