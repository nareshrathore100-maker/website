import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Product, ProductDisplayPatternSettings } from '../../types';
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Layers,
  LogIn,
  Package,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import { SafeImage } from '../common/SafeImage';

export interface CompanySlidingCatalogueProps {
  products: Product[];
  onOpenProductModal: (product: Product) => void;
  onOpenLogin: () => void;
  isHindi: boolean;
  pattern?: ProductDisplayPatternSettings;
  externalCategory?: string;
  externalCompany?: string;
  onClearExternalFilters?: () => void;
  searchInputRef?: React.RefObject<HTMLInputElement | null>;
}

export const PREFERRED_COMPANY_ORDER = [
  'Monika Industries',
  'Britannia',
  'Nestlé',
  'Cadbury',
  'Everest',
  'Tops',
  'Bambino',
  'Perfetti Van Melle',
  'Kinder Joy / Ferrero',
  'Paper Boat',
  'Lotte',
  'Monginis',
  'Kopiko',
  'Veeba',
  'Cycle Agarbatti',
  'Ashoka',
  'Fortune',
  'Amul',
  'MDH',
  'Tata',
  'Parle',
  'ITC',
  'Patanjali',
];

const CATEGORY_LABELS: Record<string, { en: string; hi: string }> = {
  ALL: { en: 'All Categories', hi: 'सभी श्रेणियां' },
  CONFECTIONERY: { en: 'Biscuits & Confectionery', hi: 'बिस्कुट व चॉकलेट' },
  SPICES: { en: 'Spices & Sauces', hi: 'मसाले व सॉस' },
  BEVERAGES: { en: 'Beverages & Drinks', hi: 'पेय पदार्थ' },
  EDIBLE_OIL: { en: 'Edible Oils', hi: 'खाद्य तेल' },
  GHEE: { en: 'Pure Ghee', hi: 'शुद्ध घी' },
  GRAINS: { en: 'Noodles & Staples', hi: 'नूडल्स व किराना' },
  PAPER_CUPS: { en: 'Paper Cups & Disposables', hi: 'पेपर कप व डिस्पोजेबल' },
};

const MOBILE_COLS_CLASS: Record<number, string> = {
  1: 'grid-cols-1',
  2: 'grid-cols-2',
};

const TABLET_COLS_CLASS: Record<number, string> = {
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
};

const DESKTOP_COLS_CLASS: Record<number, string> = {
  2: 'lg:grid-cols-2',
  3: 'lg:grid-cols-3',
  4: 'lg:grid-cols-4',
  5: 'lg:grid-cols-5',
  6: 'lg:grid-cols-6',
};

const IMAGE_RATIO_CLASS: Record<ProductDisplayPatternSettings['imageRatio'], string> = {
  '1:1': 'aspect-square',
  '4:3': 'aspect-[4/3]',
  '16:9': 'aspect-video',
};

interface ProductCardProps {
  prod: Product;
  isHindi: boolean;
  pattern: ProductDisplayPatternSettings;
  onOpenProductModal: (product: Product) => void;
  onOpenLogin: () => void;
  fixedWidth?: boolean;
  featured?: boolean;
}

const PublicProductCard: React.FC<ProductCardProps> = ({
  prod,
  isHindi,
  pattern,
  onOpenProductModal,
  onOpenLogin,
  fixedWidth = false,
  featured = false,
}) => {
  const isUnavailable = prod.availability && prod.availability !== 'AVAILABLE';
  const imgRatio = IMAGE_RATIO_CLASS[pattern.imageRatio] || 'aspect-[4/3]';

  return (
    <article
      className={`group ${
        fixedWidth ? 'w-[260px] sm:w-[285px] shrink-0 snap-start' : 'w-full'
      } rounded-2xl overflow-hidden flex flex-col justify-between bg-[var(--erp-surface)] border border-[var(--erp-border)] hover:border-[var(--erp-gold)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_14px_32px_rgba(11,21,40,0.09)] ${
        featured ? 'ring-1 ring-[var(--erp-gold)]/35' : ''
      }`}
    >
      {/* Editorial Product Frame */}
      <div
        onClick={() => onOpenProductModal(prod)}
        className={`relative ${imgRatio} w-full bg-[var(--erp-surface-2)] overflow-hidden cursor-pointer border-b border-[var(--erp-border)]/80`}
      >
        <SafeImage
          src={prod.imageUrl}
          alt={prod.name}
          company={prod.company || 'Monika Industries'}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />

        {/* Quick View subtle trigger on hover */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenProductModal(prod);
          }}
          aria-label={`Quick view ${prod.name}`}
          className="absolute top-3 right-3 w-8 h-8 rounded-lg bg-[#0B1528]/80 text-white backdrop-blur-xs opacity-90 sm:opacity-0 sm:group-hover:opacity-100 flex items-center justify-center transition hover:bg-[#0D7A6F] cursor-pointer"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>

        {pattern.showAvailabilityBadge !== false && isUnavailable && (
          <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded bg-[#0B1528]/85 text-[#FAF8F4] text-[10px] font-semibold tracking-wide">
            {isHindi ? 'अस्थायी अनुपलब्ध' : 'Currently Unavailable'}
          </span>
        )}
      </div>

      {/* Product Metadata & Actions */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--erp-gold)] truncate">
              {prod.company || prod.brand || 'Monika Industries'}
            </span>
            {pattern.showProductCode !== false && prod.productCode && (
              <span className="text-[10px] font-mono text-[var(--erp-muted)] shrink-0">
                {prod.productCode}
              </span>
            )}
          </div>

          <h4
            onClick={() => onOpenProductModal(prod)}
            className="text-[15px] font-semibold text-[var(--erp-text)] leading-snug line-clamp-2 cursor-pointer group-hover:text-[var(--erp-teal)] transition-colors"
          >
            {prod.name}
          </h4>

          {prod.hindiName && (
            <p className="text-xs text-[var(--erp-muted)] line-clamp-1">{prod.hindiName}</p>
          )}
        </div>

        <div className="space-y-3 pt-1">
          <div className="flex items-center justify-between text-[11px] py-2 border-y border-[var(--erp-border)]/80">
            <span className="text-[var(--erp-muted)] inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
              {isHindi ? 'कार्टन पैक' : 'Carton Pack'}
            </span>
            <span className="font-semibold text-[var(--erp-text)] tabular-nums font-mono text-[11px]">
              {prod.casePack} {prod.unit}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenProductModal(prod)}
              className="flex-1 py-2 px-2.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[var(--erp-gold)] text-[var(--erp-text)] text-xs font-semibold transition cursor-pointer"
            >
              {isHindi ? 'विवरण' : 'Quick View'}
            </button>
            <button
              type="button"
              onClick={onOpenLogin}
              className="flex-1 py-2 px-2.5 rounded-lg bg-[#0B1528] dark:bg-[#0D7A6F] hover:bg-[#16366B] dark:hover:bg-[#129486] text-[#FAF8F4] text-xs font-semibold transition inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{isHindi ? 'ऑर्डर करें' : 'Order'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

interface SectionRowProps {
  sectionTitle: string;
  items: Product[];
  onOpenProductModal: (product: Product) => void;
  onOpenLogin: () => void;
  isHindi: boolean;
  pattern: ProductDisplayPatternSettings;
  icon?: 'COMPANY' | 'CATEGORY';
}

const SlidingSectionRow: React.FC<SectionRowProps> = ({
  sectionTitle,
  items,
  onOpenProductModal,
  onOpenLogin,
  isHindi,
  pattern,
  icon = 'COMPANY',
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(items.length > 2);

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollContainerRef.current;
    setCanScrollLeft(scrollLeft > 10);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10);
  };

  const scroll = (direction: 'left' | 'right') => {
    if (!scrollContainerRef.current) return;
    scrollContainerRef.current.scrollBy({
      left: direction === 'left' ? -340 : 340,
      behavior: 'smooth',
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4 pb-3 border-b border-[var(--erp-border)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0B1528] dark:bg-[#172644] text-[#C8A258] border border-[#C8A258]/25 flex items-center justify-center shrink-0">
            {icon === 'CATEGORY' ? <Layers className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <h3 className="font-editorial text-xl font-semibold text-[var(--erp-text)] truncate">
              {sectionTitle}
            </h3>
            <p className="text-xs text-[var(--erp-muted)] tabular-nums">
              {items.length} {isHindi ? 'सूचीबद्ध उत्पाद' : 'products available'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => scroll('left')}
            disabled={!canScrollLeft}
            aria-label={`Scroll ${sectionTitle} left`}
            className="w-9 h-9 rounded-lg flex items-center justify-center border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] hover:border-[var(--erp-gold)] disabled:opacity-35 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => scroll('right')}
            disabled={!canScrollRight}
            aria-label={`Scroll ${sectionTitle} right`}
            className="w-9 h-9 rounded-lg flex items-center justify-center border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] hover:border-[var(--erp-gold)] disabled:opacity-35 transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex gap-5 overflow-x-auto scroll-smooth pb-2 pt-1 snap-x snap-mandatory no-scrollbar"
      >
        {items.map((prod) => (
          <PublicProductCard
            key={prod.id}
            prod={prod}
            isHindi={isHindi}
            pattern={pattern}
            onOpenProductModal={onOpenProductModal}
            onOpenLogin={onOpenLogin}
            fixedWidth
          />
        ))}
      </div>
    </div>
  );
};

export const CompanySlidingCatalogue: React.FC<CompanySlidingCatalogueProps> = ({
  products,
  onOpenProductModal,
  onOpenLogin,
  isHindi,
  pattern: incomingPattern,
  externalCategory,
  externalCompany,
  onClearExternalFilters,
  searchInputRef,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState<string>('ALL');
  const [carouselIdx, setCarouselIdx] = useState(0);

  useEffect(() => {
    if (externalCategory) {
      setSelectedCategory(externalCategory);
    }
  }, [externalCategory]);

  useEffect(() => {
    if (externalCompany) {
      setSelectedCompanyFilter(externalCompany);
    }
  }, [externalCompany]);

  const pattern: ProductDisplayPatternSettings = useMemo(
    () => ({
      layout: 'BRAND_WISE',
      columnsDesktop: 4,
      columnsTablet: 2,
      columnsMobile: 2,
      maxProducts: 80,
      imageRatio: '4:3',
      cardStyle: 'ELEVATED',
      sortBy: 'COMPANY_WISE',
      showCategoryFilter: true,
      showBrandFilter: true,
      showProductCode: true,
      showBrandBadge: true,
      showAvailabilityBadge: true,
      ...incomingPattern,
    }),
    [incomingPattern]
  );

  const visibleBaseProducts = useMemo(() => {
    const active = products.filter(
      (prod) => !prod.isArchived && prod.availability !== 'HIDDEN_FROM_SHOPKEEPER'
    );
    if (pattern.selectedProductIds && pattern.selectedProductIds.length > 0) {
      const selectedSet = new Set(pattern.selectedProductIds);
      const curated = active.filter((p) => selectedSet.has(p.id));
      if (curated.length > 0) {
        if (pattern.sortBy === 'MANUAL') {
          const orderMap = new Map(pattern.selectedProductIds.map((id, i) => [id, i]));
          curated.sort((a, b) => (orderMap.get(a.id) ?? 9999) - (orderMap.get(b.id) ?? 9999));
        }
        return curated;
      }
    }
    const copy = [...active];
    if (pattern.sortBy === 'NEWEST') {
      copy.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } else if (pattern.sortBy === 'DISPLAY_ORDER') {
      copy.sort((a, b) => (a.displayOrder ?? 9999) - (b.displayOrder ?? 9999));
    } else if (pattern.sortBy === 'POPULAR') {
      copy.sort((a, b) => (b.stockCases || 0) - (a.stockCases || 0));
    } else if (pattern.sortBy === 'COMPANY_WISE') {
      copy.sort((a, b) => {
        const cA = PREFERRED_COMPANY_ORDER.indexOf(a.company || 'Monika Industries');
        const cB = PREFERRED_COMPANY_ORDER.indexOf(b.company || 'Monika Industries');
        return (cA === -1 ? 999 : cA) - (cB === -1 ? 999 : cB);
      });
    }
    return copy;
  }, [products, pattern.selectedProductIds, pattern.sortBy]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    visibleBaseProducts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['ALL', ...Array.from(set)];
  }, [visibleBaseProducts]);

  const allAvailableCompanies = useMemo(() => {
    const set = new Set<string>();
    visibleBaseProducts.forEach((p) => {
      if (p.company) set.add(p.company.trim());
    });
    return Array.from(set).sort((a, b) => {
      const idxA = PREFERRED_COMPANY_ORDER.indexOf(a);
      const idxB = PREFERRED_COMPANY_ORDER.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [visibleBaseProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visibleBaseProducts.filter((prod) => {
      const matchesSearch =
        !q ||
        prod.name.toLowerCase().includes(q) ||
        (prod.hindiName && prod.hindiName.toLowerCase().includes(q)) ||
        (prod.company && prod.company.toLowerCase().includes(q)) ||
        (prod.brand && prod.brand.toLowerCase().includes(q)) ||
        (prod.productCode && prod.productCode.toLowerCase().includes(q));

      const matchesCategory = selectedCategory === 'ALL' || prod.category === selectedCategory;
      const matchesCompany =
        selectedCompanyFilter === 'ALL' || (prod.company || 'Monika Industries') === selectedCompanyFilter;

      return matchesSearch && matchesCategory && matchesCompany;
    });
    const limit = pattern.maxProducts || pattern.maxVisibleProducts || 80;
    return list.slice(0, limit);
  }, [
    visibleBaseProducts,
    searchQuery,
    selectedCategory,
    selectedCompanyFilter,
    pattern.maxProducts,
    pattern.maxVisibleProducts,
  ]);

  const groupedByCompany = useMemo(() => {
    const map = new Map<string, Product[]>();
    filteredProducts.forEach((prod) => {
      const company = prod.company?.trim() || 'Monika Industries';
      if (!map.has(company)) map.set(company, []);
      map.get(company)!.push(prod);
    });

    const sortedEntries: [string, Product[]][] = [];
    PREFERRED_COMPANY_ORDER.forEach((preferred) => {
      if (map.has(preferred)) {
        sortedEntries.push([preferred, map.get(preferred)!]);
        map.delete(preferred);
      }
    });
    map.forEach((items, company) => sortedEntries.push([company, items]));
    return sortedEntries;
  }, [filteredProducts]);

  const groupedByCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    filteredProducts.forEach((prod) => {
      const cat = prod.category || 'GENERAL';
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat)!.push(prod);
    });
    return Array.from(map.entries());
  }, [filteredProducts]);

  const gridClass = `grid gap-5 ${MOBILE_COLS_CLASS[pattern.columnsMobile] || 'grid-cols-2'} ${
    TABLET_COLS_CLASS[pattern.columnsTablet] || 'sm:grid-cols-2'
  } ${DESKTOP_COLS_CLASS[pattern.columnsDesktop] || 'lg:grid-cols-4'}`;

  const headingTitle = isHindi
    ? pattern.sectionHeadingHi || 'उत्पाद संग्रह एवं पार्टनर ब्रांड्स'
    : pattern.sectionHeading || 'Curated Product Catalogue';

  const hasActiveFilters =
    Boolean(searchQuery.trim()) || selectedCategory !== 'ALL' || selectedCompanyFilter !== 'ALL';

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategory('ALL');
    setSelectedCompanyFilter('ALL');
    onClearExternalFilters?.();
  };

  return (
    <div id="catalogue-section" className="space-y-8">
      {/* Editorial Section Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="mi-kicker">
            {isHindi ? 'डिजिटल उत्पाद कैटलॉग' : 'PRODUCT COLLECTION'}
          </p>
          <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--erp-text)] tracking-tight">
            {headingTitle}
          </h2>
          <p className="text-sm text-[var(--erp-muted)] max-w-2xl leading-relaxed">
            {isHindi
              ? 'कंपनी, श्रेणी और कार्टन पैकिंग के अनुसार मोनिका इंडस्ट्रीज व प्रमुख पार्टनर ब्रांड्स के उत्पाद देखें।'
              : 'Explore our portfolio of distributed FMCG brands and paper products organized by company, category, and carton packing.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenLogin}
          className="self-start md:self-auto px-5 py-2.5 rounded-lg bg-[#0B1528] dark:bg-[#0D7A6F] hover:bg-[#16366B] dark:hover:bg-[#129486] text-[#FAF8F4] text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer shrink-0"
        >
          <span>{isHindi ? 'दुकानदार लॉगिन कर ऑर्डर करें' : 'Login to Place Orders'}</span>
          <ArrowRight className="w-3.5 h-3.5 text-[#C8A258] dark:text-white" />
        </button>
      </div>

      {/* Clean Search & Filter Bar */}
      <div className="rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                isHindi
                  ? 'उत्पाद, ब्रांड या प्रोडक्ट कोड खोजें...'
                  : 'Search products, brands, or product codes...'
              }
              className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[var(--erp-surface-2)]/70 border border-[var(--erp-border)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:border-[var(--erp-teal)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 text-xs text-[var(--erp-muted)] shrink-0">
            <span className="font-mono tabular-nums px-3 py-2 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <strong className="text-[var(--erp-text)]">{filteredProducts.length}</strong>{' '}
              {isHindi ? 'उत्पाद' : 'items'} · <strong className="text-[var(--erp-text)]">{groupedByCompany.length}</strong>{' '}
              {isHindi ? 'ब्रांड्स' : 'brands'}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3 py-2 rounded-xl border border-[var(--erp-border)] hover:border-[var(--erp-gold)] text-[var(--erp-text)] font-semibold transition cursor-pointer"
              >
                {isHindi ? 'रीसेट' : 'Reset'}
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        {pattern.showCategoryFilter !== false && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {availableCategories.map((catId) => {
              const meta = CATEGORY_LABELS[catId];
              const label = meta
                ? isHindi
                  ? meta.hi
                  : meta.en
                : catId.replace(/_/g, ' ');
              const active = selectedCategory === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => setSelectedCategory(catId)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer border ${
                    active
                      ? 'bg-[#0B1528] dark:bg-[#0D7A6F] text-[#FAF8F4] border-[#0B1528] dark:border-[#0D7A6F]'
                      : 'bg-transparent text-[var(--erp-muted)] border-[var(--erp-border)] hover:text-[var(--erp-text)] hover:border-[var(--erp-gold)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}

        {/* Brand Filter Rail */}
        {pattern.showBrandFilter !== false && allAvailableCompanies.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-3 border-t border-[var(--erp-border)]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--erp-muted)] mr-1 shrink-0">
              {isHindi ? 'ब्रांड:' : 'Brand:'}
            </span>
            <button
              type="button"
              onClick={() => setSelectedCompanyFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                selectedCompanyFilter === 'ALL'
                  ? 'bg-[var(--erp-gold-soft)] text-[var(--erp-text)] font-semibold border border-[var(--erp-gold)]/50'
                  : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)]'
              }`}
            >
              {isHindi ? 'सभी' : 'All'}
            </button>
            {allAvailableCompanies.map((comp) => {
              const active = selectedCompanyFilter === comp;
              return (
                <button
                  key={comp}
                  type="button"
                  onClick={() => setSelectedCompanyFilter(comp)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-[var(--erp-gold-soft)] text-[var(--erp-text)] font-semibold border border-[var(--erp-gold)]/50'
                      : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)]'
                  }`}
                >
                  {comp}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Product Listing Body */}
      {filteredProducts.length === 0 ? (
        <div className="text-center py-16 bg-[var(--erp-surface)] rounded-2xl border border-[var(--erp-border)] space-y-3">
          <ShoppingBag className="w-10 h-10 text-[var(--erp-muted)] mx-auto opacity-45" />
          <p className="text-base font-semibold text-[var(--erp-text)]">
            {isHindi ? 'इस फ़िल्टर के लिए कोई उत्पाद नहीं मिला' : 'No products match this filter'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="px-4 py-2 rounded-lg border border-[var(--erp-border)] hover:border-[var(--erp-gold)] text-xs font-semibold text-[var(--erp-text)] cursor-pointer"
            >
              {isHindi ? 'सभी उत्पाद दिखाएं' : 'Show All Products'}
            </button>
          )}
        </div>
      ) : hasActiveFilters || pattern.layout === 'GRID' ? (
        <div className={gridClass}>
          {filteredProducts.map((prod) => (
            <PublicProductCard
              key={prod.id}
              prod={prod}
              isHindi={isHindi}
              pattern={pattern}
              onOpenProductModal={onOpenProductModal}
              onOpenLogin={onOpenLogin}
            />
          ))}
        </div>
      ) : pattern.layout === 'FEATURED_CARDS' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredProducts.map((prod) => (
            <PublicProductCard
              key={prod.id}
              prod={prod}
              isHindi={isHindi}
              pattern={pattern}
              onOpenProductModal={onOpenProductModal}
              onOpenLogin={onOpenLogin}
              featured
            />
          ))}
        </div>
      ) : pattern.layout === 'HORIZONTAL_SLIDER' ? (
        <div className="p-6 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
          <SlidingSectionRow
            sectionTitle={headingTitle}
            items={filteredProducts}
            onOpenProductModal={onOpenProductModal}
            onOpenLogin={onOpenLogin}
            isHindi={isHindi}
            pattern={pattern}
          />
        </div>
      ) : pattern.layout === 'CAROUSEL' ? (
        <div className="p-6 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono text-[var(--erp-muted)]">
              {Math.min(filteredProducts.length, carouselIdx + 1)}–
              {Math.min(filteredProducts.length, carouselIdx + pattern.columnsDesktop)} /{' '}
              {filteredProducts.length}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCarouselIdx((i) => Math.max(0, i - pattern.columnsDesktop))}
                disabled={carouselIdx === 0}
                className="w-9 h-9 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-center disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setCarouselIdx((i) =>
                    i + pattern.columnsDesktop >= filteredProducts.length ? 0 : i + pattern.columnsDesktop
                  )
                }
                className="w-9 h-9 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className={gridClass}>
            {filteredProducts.slice(carouselIdx, carouselIdx + pattern.columnsDesktop).map((prod) => (
              <PublicProductCard
                key={prod.id}
                prod={prod}
                isHindi={isHindi}
                pattern={pattern}
                onOpenProductModal={onOpenProductModal}
                onOpenLogin={onOpenLogin}
              />
            ))}
          </div>
        </div>
      ) : pattern.layout === 'CATEGORY_WISE' ? (
        <div className="space-y-8">
          {groupedByCategory.map(([catName, items]) => (
            <div
              key={catName}
              className="p-5 sm:p-6 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]"
            >
              <SlidingSectionRow
                sectionTitle={
                  CATEGORY_LABELS[catName]
                    ? isHindi
                      ? CATEGORY_LABELS[catName].hi
                      : CATEGORY_LABELS[catName].en
                    : catName.replace(/_/g, ' ')
                }
                items={items}
                onOpenProductModal={onOpenProductModal}
                onOpenLogin={onOpenLogin}
                isHindi={isHindi}
                pattern={pattern}
                icon="CATEGORY"
              />
            </div>
          ))}
        </div>
      ) : pattern.layout === 'COMPACT_LIST' ? (
        <div className="divide-y divide-[var(--erp-border)] rounded-2xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden">
          {filteredProducts.map((prod) => (
            <div
              key={prod.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3 hover:bg-[var(--erp-surface-2)]/50 transition"
            >
              <div className="flex items-center gap-3.5 min-w-0 flex-1">
                <SafeImage
                  src={prod.imageUrl}
                  alt={prod.name}
                  company={prod.company || 'Monika Industries'}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[var(--erp-border)]"
                />
                <div className="min-w-0">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--erp-gold)]">
                    {prod.company || 'Monika Industries'}
                  </div>
                  <div className="font-semibold text-sm text-[var(--erp-text)] truncate">{prod.name}</div>
                  <div className="text-xs text-[var(--erp-muted)] truncate font-mono mt-0.5">
                    1 Carton = {prod.casePack} {prod.unit}
                    {pattern.showProductCode !== false && prod.productCode ? ` · ${prod.productCode}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenProductModal(prod)}
                  className="px-3.5 py-2 rounded-lg border border-[var(--erp-border)] text-xs font-semibold hover:border-[var(--erp-gold)] cursor-pointer"
                >
                  {isHindi ? 'विवरण' : 'Quick View'}
                </button>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="px-3.5 py-2 rounded-lg bg-[#0B1528] dark:bg-[#0D7A6F] text-white text-xs font-semibold cursor-pointer"
                >
                  {isHindi ? 'ऑर्डर करें' : 'Order'}
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByCompany.map(([companyName, items]) => (
            <div
              key={companyName}
              className="p-5 sm:p-6 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]"
            >
              <SlidingSectionRow
                sectionTitle={companyName}
                items={items}
                onOpenProductModal={onOpenProductModal}
                onOpenLogin={onOpenLogin}
                isHindi={isHindi}
                pattern={pattern}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
