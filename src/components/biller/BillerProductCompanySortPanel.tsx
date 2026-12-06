import React, { useMemo, useState } from 'react';
import {
  Package,
  Search,
  Plus,
  Edit3,
  Building2,
  ArrowUp,
  ArrowDown,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  SlidersHorizontal,
  Boxes,
  Save,
  GripVertical,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CompanyMasterRecord, Product, ProductAvailability } from '../../types';

interface BillerProductCompanySortPanelProps {
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
}

type MasterSubTab = 'PRODUCTS' | 'COMPANIES' | 'SORTING' | 'STOCK_ADJUSTMENTS';

export const BillerProductCompanySortPanel: React.FC<BillerProductCompanySortPanelProps> = ({
  onNotify,
}) => {
  const {
    products,
    companies,
    stockAdjustments,
    companySettings,
    currentUser,
    addProduct,
    updateProduct,
    updateProductAvailability,
    createCompanyMaster,
    updateCompanyMaster,
    createStockAdjustment,
    saveCompanySortOrder,
    saveProductSortOrder,
    toggleSortSequenceLock,
    uploadMediaFile,
  } = useApp();

  const [subTab, setSubTab] = useState<MasterSubTab>('PRODUCTS');

  // Product Filters
  const [prodSearch, setProdSearch] = useState('');
  const [prodCompanyFilter, setProdCompanyFilter] = useState('ALL');
  const [prodAvailFilter, setProdAvailFilter] = useState('ALL');

  // Permissions (strictly honor Admin grants)
  const isAdmin = currentUser.role === 'ADMIN' || currentUser.role === 'SUPER_ADMIN';
  const bp = currentUser.billerPermissions;
  const hasPerm = (k: keyof NonNullable<typeof bp>, fallback = true) =>
    isAdmin ? true : bp && bp[k] !== undefined ? Boolean(bp[k]) : fallback;

  const canAddProduct =
    hasPerm('addProduct', true) && companySettings.rolePermissions?.billerCanManageProducts !== false;
  const canEditProduct =
    hasPerm('editProduct', true) && companySettings.rolePermissions?.billerCanManageProducts !== false;
  const canToggleVisibility = hasPerm('toggleProductVisibility', true);
  const canMarkOutOfStock =
    hasPerm('markOutOfStock', true) &&
    companySettings.rolePermissions?.billerCanChangeProductAvailability !== false;
  const canManageCompanies = hasPerm('manageCompanies', true);
  const canAdjustStock = hasPerm('adjustStock', true);
  const canOverrideSortLock = hasPerm('overrideSortLock', false);
  const canViewRates = isAdmin || hasPerm('viewProductRates', true);
  const canViewPurchaseCost = isAdmin || bp?.viewProfitAndLoss === true;

  const isSortLockedForActor =
    Boolean(companySettings.sortSequenceLocked) && !isAdmin && !canOverrideSortLock;

  // Add/Edit Product Modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProd, setEditingProd] = useState<Product | null>(null);
  const [prodForm, setProdForm] = useState({
    name: '',
    hindiName: '',
    company: companies[0]?.name || 'Monika Industries',
    category: 'EDIBLE_OIL' as Product['category'],
    unit: 'Pcs',
    casePack: 12,
    packingDetails: '12 Pcs / Carton',
    productCode: '',
    changeReason: '',
  });
  const [prodBusy, setProdBusy] = useState(false);

  // Stock Adjustment Modal
  const [stockTargetProd, setStockTargetProd] = useState<Product | null>(null);
  const [stockAdjType, setStockAdjType] = useState<'ADD' | 'LESS'>('ADD');
  const [stockAdjQty, setStockAdjQty] = useState<number>(0);
  const [stockAdjReason, setStockAdjReason] = useState('');
  const [stockAdjNote, setStockAdjNote] = useState('');
  const [stockAdjBusy, setStockAdjBusy] = useState(false);

  // Company Add/Edit Modal
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [editingComp, setEditingComp] = useState<CompanyMasterRecord | null>(null);
  const [compForm, setCompForm] = useState({
    name: '',
    code: '',
    hindiName: '',
    description: '',
    logoUrl: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });
  const [compBusy, setCompBusy] = useState(false);

  // Sorting State (Company + Products inside selected Company)
  const sortedCompaniesMaster = useMemo(
    () =>
      [...companies].sort(
        (a, b) => (a.displayOrder ?? 9999) - (b.displayOrder ?? 9999) || a.name.localeCompare(b.name)
      ),
    [companies]
  );

  const [companyOrderIds, setCompanyOrderIds] = useState<string[]>([]);
  const effectiveCompanyOrder = useMemo(() => {
    const existingIds = new Set(sortedCompaniesMaster.map((c) => c.id));
    const ordered = companyOrderIds.filter((id) => existingIds.has(id));
    sortedCompaniesMaster.forEach((c) => {
      if (!ordered.includes(c.id)) ordered.push(c.id);
    });
    return ordered
      .map((id) => sortedCompaniesMaster.find((c) => c.id === id)!)
      .filter(Boolean);
  }, [sortedCompaniesMaster, companyOrderIds]);

  const [sortCompanyName, setSortCompanyName] = useState<string>(
    sortedCompaniesMaster[0]?.name || 'Monika Industries'
  );
  const [productOrderIds, setProductOrderIds] = useState<string[]>([]);
  const [dragCompIdx, setDragCompIdx] = useState<number | null>(null);
  const [dragProdIdx, setDragProdIdx] = useState<number | null>(null);
  const [sortBusy, setSortBusy] = useState(false);

  const companyProductsSorted = useMemo(() => {
    const base = products
      .filter(
        (p) =>
          p.isArchived !== true &&
          (p.company || p.brand || 'Monika Industries').trim().toLowerCase() ===
            sortCompanyName.trim().toLowerCase()
      )
      .sort((a, b) => (a.displayOrder ?? 9999) - (b.displayOrder ?? 9999) || a.name.localeCompare(b.name));

    const validIds = new Set(base.map((p) => p.id));
    const ordered = productOrderIds.filter((id) => validIds.has(id));
    base.forEach((p) => {
      if (!ordered.includes(p.id)) ordered.push(p.id);
    });
    return ordered.map((id) => base.find((p) => p.id === id)!).filter(Boolean);
  }, [products, sortCompanyName, productOrderIds]);

  const filteredProducts = useMemo(() => {
    const q = prodSearch.trim().toLowerCase();
    return [...products]
      .filter((p) => p.isArchived !== true)
      .filter((p) => {
        if (prodCompanyFilter !== 'ALL' && (p.company || p.brand || '') !== prodCompanyFilter)
          return false;
        if (prodAvailFilter !== 'ALL' && (p.availability || 'AVAILABLE') !== prodAvailFilter)
          return false;
        if (
          q &&
          !`${p.name} ${p.hindiName} ${p.company || ''} ${p.productCode || ''}`
            .toLowerCase()
            .includes(q)
        )
          return false;
        return true;
      })
      .sort((a, b) => (a.displayOrder ?? 9999) - (b.displayOrder ?? 9999));
  }, [products, prodSearch, prodCompanyFilter, prodAvailFilter]);

  const openAddProduct = () => {
    setEditingProd(null);
    setProdForm({
      name: '',
      hindiName: '',
      company: companies[0]?.name || 'Monika Industries',
      category: 'EDIBLE_OIL',
      unit: 'Pcs',
      casePack: 12,
      packingDetails: '12 Pcs / Carton',
      productCode: '',
      changeReason: '',
    });
    setProdModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProd(p);
    setProdForm({
      name: p.name,
      hindiName: p.hindiName || '',
      company: p.company || p.brand || 'Monika Industries',
      category: p.category,
      unit: p.unit,
      casePack: Number(p.casePack || 1),
      packingDetails: p.packingDetails || p.packingSize || '',
      productCode: p.productCode || '',
      changeReason: '',
    });
    setProdModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.name.trim()) return;
    setProdBusy(true);
    try {
      if (editingProd) {
        await updateProduct(editingProd.id, {
          name: prodForm.name.trim(),
          hindiName: prodForm.hindiName.trim() || prodForm.name.trim(),
          company: prodForm.company,
          category: prodForm.category,
          unit: prodForm.unit,
          casePack: Math.max(1, Number(prodForm.casePack) || 1),
          packingDetails: prodForm.packingDetails.trim(),
          productCode: prodForm.productCode.trim() || undefined,
        });
        onNotify(`${prodForm.name} अपडेट हो गया।`);
      } else {
        await addProduct({
          name: prodForm.name.trim(),
          hindiName: prodForm.hindiName.trim() || prodForm.name.trim(),
          company: prodForm.company,
          brand: prodForm.company,
          category: prodForm.category,
          unit: prodForm.unit,
          casePack: Math.max(1, Number(prodForm.casePack) || 1),
          packingDetails: prodForm.packingDetails.trim(),
          productCode: prodForm.productCode.trim() || undefined,
          stockCases: 0,
        });
        onNotify(`${prodForm.name} प्रोडक्ट मास्टर में जोड़ा गया।`);
      }
      setProdModalOpen(false);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Product save failed', 'err');
    } finally {
      setProdBusy(false);
    }
  };

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compForm.name.trim()) return;
    setCompBusy(true);
    const res = editingComp
      ? await updateCompanyMaster(editingComp.id, {
          name: compForm.name.trim(),
          code: compForm.code.trim() || undefined,
          hindiName: compForm.hindiName.trim() || undefined,
          description: compForm.description.trim() || undefined,
          logoUrl: compForm.logoUrl.trim() || undefined,
          status: compForm.status,
        })
      : await createCompanyMaster({
          name: compForm.name.trim(),
          code: compForm.code.trim() || undefined,
          hindiName: compForm.hindiName.trim() || undefined,
          description: compForm.description.trim() || undefined,
          logoUrl: compForm.logoUrl.trim() || undefined,
        });
    setCompBusy(false);
    if (!res.success) {
      onNotify(res.error || 'Company save failed', 'err');
    } else {
      onNotify(`${compForm.name} कंपनी सेव हो गई।`);
      setCompModalOpen(false);
    }
  };

  const handleSubmitStockAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTargetProd || stockAdjQty <= 0 || !stockAdjReason.trim()) return;
    setStockAdjBusy(true);
    const res = await createStockAdjustment({
      productId: stockTargetProd.id,
      adjustmentType: stockAdjType,
      quantityUnits: Number(stockAdjQty),
      reason: stockAdjReason.trim(),
      referenceNote: stockAdjNote.trim() || undefined,
    });
    setStockAdjBusy(false);
    if (!res.success) {
      onNotify(res.error || 'Stock adjustment failed', 'err');
    } else {
      onNotify(
        `${res.adjustment?.adjustmentNumber || ''} · ${stockTargetProd.name}: ${
          res.adjustment?.previousUnits
        } → ${res.adjustment?.newUnits} ${stockTargetProd.unit}`
      );
      setStockTargetProd(null);
      setStockAdjQty(0);
      setStockAdjReason('');
      setStockAdjNote('');
    }
  };

  const moveCompanyIdx = (idx: number, dir: -1 | 1) => {
    const ids = effectiveCompanyOrder.map((c) => c.id);
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= ids.length) return;
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    setCompanyOrderIds(ids);
  };

  const moveProductIdx = (idx: number, dir: -1 | 1) => {
    const ids = companyProductsSorted.map((p) => p.id);
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= ids.length) return;
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    setProductOrderIds(ids);
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Sub-navigation Header */}
      <div className="mi-card p-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'PRODUCTS', label: `Products (${filteredProducts.length})`, icon: Package },
              { id: 'COMPANIES', label: `Companies (${companies.length})`, icon: Building2 },
              { id: 'SORTING', label: 'Company & Product Sorting', icon: SlidersHorizontal },
              { id: 'STOCK_ADJUSTMENTS', label: `Stock Adjustments (${stockAdjustments.length})`, icon: Boxes },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  subTab === t.id
                    ? 'bg-[#142B3B] text-white dark:bg-[#13A89E]'
                    : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2">
          {subTab === 'PRODUCTS' && canAddProduct && (
            <button
              type="button"
              onClick={openAddProduct}
              className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </button>
          )}
          {subTab === 'COMPANIES' && canManageCompanies && (
            <button
              type="button"
              onClick={() => {
                setEditingComp(null);
                setCompForm({
                  name: '',
                  code: '',
                  hindiName: '',
                  description: '',
                  logoUrl: '',
                  status: 'ACTIVE',
                });
                setCompModalOpen(true);
              }}
              className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Add Company
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: PRODUCTS */}
      {subTab === 'PRODUCTS' && (
        <div className="mi-card p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[var(--erp-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search product / code / company..."
                className="mi-input pl-8 py-1.5 w-full"
              />
            </div>
            <select
              value={prodCompanyFilter}
              onChange={(e) => setProdCompanyFilter(e.target.value)}
              className="mi-input py-1.5"
            >
              <option value="ALL">All Companies</option>
              {sortedCompaniesMaster.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={prodAvailFilter}
              onChange={(e) => setProdAvailFilter(e.target.value)}
              className="mi-input py-1.5"
            >
              <option value="ALL">All Availability</option>
              <option value="AVAILABLE">AVAILABLE</option>
              <option value="TEMPORARILY_UNAVAILABLE">OUT OF STOCK / UNAVAILABLE</option>
              <option value="HIDDEN_FROM_SHOPKEEPER">HIDDEN FROM SHOPKEEPER</option>
              <option value="DISCONTINUED">DISCONTINUED</option>
            </select>
          </div>

          <div className="erp-table-wrap">
            <table className="mi-table w-full text-left">
              <thead>
                <tr>
                  <th>Seq</th>
                  <th>Product &amp; Company</th>
                  <th>Pack / Unit</th>
                  <th className="text-right">Available Stock</th>
                  {canViewRates && <th className="text-right">Sale Rate / MRP</th>}
                  {canViewPurchaseCost && <th className="text-right">Avg Cost / Valuation</th>}
                  <th>Visibility &amp; Stock Flag</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map((p) => {
                  const availUnits = Number(p.currentAvailableUnits ?? (p.stockCases || 0) * (p.casePack || 1));
                  const isOut = p.availability === 'TEMPORARILY_UNAVAILABLE';
                  return (
                    <tr key={p.id} className="hover:bg-[var(--erp-surface-2)]/60">
                      <td className="font-mono font-bold text-[var(--erp-muted)]">
                        #{p.displayOrder ?? '-'}
                      </td>
                      <td>
                        <div className="font-bold text-[var(--erp-text)]">{p.name}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          {p.company || p.brand || 'Monika Industries'}
                          {p.productCode ? ` · ${p.productCode}` : ''}
                        </div>
                      </td>
                      <td className="text-[11px]">
                        <div>{p.packingDetails || p.packingSize || `${p.casePack} ${p.unit}/Ctn`}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          Case Pack: {p.casePack} {p.unit}
                        </div>
                      </td>
                      <td className="text-right font-mono font-bold tabular-nums">
                        <span className={availUnits <= 0 ? 'text-rose-600' : 'text-[#21966F]'}>
                          {availUnits} {p.unit}
                        </span>
                      </td>
                      {canViewRates && (
                        <td className="text-right font-mono tabular-nums">
                          <div>₹{(p.sellingRate ?? p.ratePerUnit ?? 0).toLocaleString('en-IN')}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">
                            MRP ₹{(p.mrp || 0).toLocaleString('en-IN')}
                          </div>
                        </td>
                      )}
                      {canViewPurchaseCost && (
                        <td className="text-right font-mono tabular-nums">
                          <div>₹{(p.weightedAvgPurchaseRate ?? p.purchaseRate ?? 0).toLocaleString('en-IN')}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">
                            Val ₹{(p.stockValuation || 0).toLocaleString('en-IN')}
                          </div>
                        </td>
                      )}
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            disabled={!canToggleVisibility}
                            onClick={async () => {
                              try {
                                await updateProduct(p.id, { showToShopkeeper: p.showToShopkeeper === false });
                                onNotify(`${p.name} Shopkeeper visibility updated.`);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Update failed', 'err');
                              }
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40 ${
                              p.showToShopkeeper !== false
                                ? 'bg-teal-500/15 text-teal-800 dark:text-teal-200'
                                : 'bg-rose-500/15 text-rose-700'
                            }`}
                          >
                            {p.showToShopkeeper !== false ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />}
                            Shop
                          </button>
                          <button
                            type="button"
                            disabled={!canToggleVisibility}
                            onClick={async () => {
                              try {
                                await updateProduct(p.id, { showToSalesman: p.showToSalesman === false });
                                onNotify(`${p.name} Salesman visibility updated.`);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Update failed', 'err');
                              }
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer disabled:opacity-40 ${
                              p.showToSalesman !== false
                                ? 'bg-sky-500/15 text-sky-800 dark:text-sky-200'
                                : 'bg-rose-500/15 text-rose-700'
                            }`}
                          >
                            {p.showToSalesman !== false ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />}
                            Sales
                          </button>
                          <button
                            type="button"
                            disabled={!canMarkOutOfStock}
                            onClick={async () => {
                              const nextAvail: ProductAvailability = isOut
                                ? 'AVAILABLE'
                                : 'TEMPORARILY_UNAVAILABLE';
                              try {
                                await updateProductAvailability(
                                  p.id,
                                  nextAvail,
                                  isOut ? undefined : 'Marked Out of Stock by Biller'
                                );
                                onNotify(`${p.name} marked ${nextAvail}`);
                              } catch (err) {
                                onNotify(err instanceof Error ? err.message : 'Update failed', 'err');
                              }
                            }}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer disabled:opacity-40 ${
                              isOut
                                ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                                : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {isOut ? 'OUT OF STOCK' : 'IN STOCK'}
                          </button>
                        </div>
                      </td>
                      <td className="text-right whitespace-nowrap space-x-1">
                        {canAdjustStock && (
                          <button
                            type="button"
                            onClick={() => {
                              setStockTargetProd(p);
                              setStockAdjType('ADD');
                              setStockAdjQty(0);
                              setStockAdjReason('');
                              setStockAdjNote('');
                            }}
                            className="px-2 py-1 rounded-lg bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold text-[11px] cursor-pointer"
                          >
                            +/- Stock
                          </button>
                        )}
                        {canEditProduct && (
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="px-2 py-1 rounded-lg bg-[var(--erp-surface-2)] border border-[var(--erp-border)] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" /> Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: COMPANIES */}
      {subTab === 'COMPANIES' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sortedCompaniesMaster.map((c) => {
            const linkedCount = products.filter(
              (p) => (p.company || p.brand || '').trim().toLowerCase() === c.name.trim().toLowerCase()
            ).length;
            return (
              <div key={c.id} className="mi-card p-4 space-y-2 flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {c.logoUrl ? (
                      <img
                        src={c.logoUrl}
                        alt={c.name}
                        className="w-10 h-10 rounded-lg object-cover border border-[var(--erp-border)] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-[#13A89E]/15 text-[#13A89E] font-bold flex items-center justify-center shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--erp-text)] truncate">{c.name}</div>
                      <div className="text-[10px] font-mono text-[var(--erp-muted)]">
                        {c.code} · Seq #{c.displayOrder ?? '-'} · {linkedCount} products
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      c.status === 'ACTIVE'
                        ? 'bg-emerald-500/15 text-emerald-700'
                        : 'bg-rose-500/15 text-rose-700'
                    }`}
                  >
                    {c.status}
                  </span>
                </div>
                {c.description && (
                  <p className="text-[11px] text-[var(--erp-muted)]">{c.description}</p>
                )}
                {canManageCompanies && (
                  <div className="flex justify-end pt-1 border-t border-[var(--erp-border)]">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingComp(c);
                        setCompForm({
                          name: c.name,
                          code: c.code,
                          hindiName: c.hindiName || '',
                          description: c.description || '',
                          logoUrl: c.logoUrl || '',
                          status: c.status,
                        });
                        setCompModalOpen(true);
                      }}
                      className="mi-btn-outline px-3 py-1 text-[11px]"
                    >
                      Edit Company
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: COMPANY-WISE & PRODUCT-WISE CUSTOM SORTING */}
      {subTab === 'SORTING' && (
        <div className="space-y-4">
          <div className="mi-card p-3.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-[11px]">
              <strong>कंपनी और उत्पाद कस्टम क्रम (Catalog Sort Sequence):</strong>{' '}
              {companySettings.sortSequenceLocked ? (
                <span className="text-rose-600 font-bold">
                  LOCKED by Admin {canOverrideSortLock ? '(Override Allowed)' : ''}
                </span>
              ) : (
                <span className="text-emerald-700 font-bold">UNLOCKED — Drag or Use Arrows</span>
              )}
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={async () => {
                  const r = await toggleSortSequenceLock(!companySettings.sortSequenceLocked);
                  if (!r.success) onNotify(r.error || 'Toggle lock failed', 'err');
                  else
                    onNotify(
                      companySettings.sortSequenceLocked ? 'Sort Order Unlocked!' : 'Sort Order Locked!'
                    );
                }}
                className="mi-btn-outline px-3 py-1.5 text-[11px] inline-flex items-center gap-1"
              >
                {companySettings.sortSequenceLocked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" /> Unlock Sorting
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" /> Lock Sorting
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Section A: Company Sort Order */}
            <div className="mi-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-sm">A. Company Display Order</h3>
                <button
                  type="button"
                  disabled={isSortLockedForActor || sortBusy}
                  onClick={async () => {
                    setSortBusy(true);
                    const res = await saveCompanySortOrder(effectiveCompanyOrder.map((c) => c.id));
                    setSortBusy(false);
                    if (!res.success) onNotify(res.error || 'Company sort save failed', 'err');
                    else onNotify('Company Display Order सेव हो गया!');
                  }}
                  className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" /> Save Company Order
                </button>
              </div>
              <div className="space-y-1.5 max-h-[440px] overflow-y-auto">
                {effectiveCompanyOrder.map((c, idx) => (
                  <div
                    key={c.id}
                    draggable={!isSortLockedForActor}
                    onDragStart={() => setDragCompIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragCompIdx === null || dragCompIdx === idx) return;
                      const ids = effectiveCompanyOrder.map((x) => x.id);
                      const [moved] = ids.splice(dragCompIdx, 1);
                      ids.splice(idx, 0, moved);
                      setCompanyOrderIds(ids);
                      setDragCompIdx(null);
                    }}
                    className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-[var(--erp-muted)] shrink-0" />
                      <span className="px-2 py-0.5 rounded bg-[#142B3B] text-white font-mono font-bold text-[10px]">
                        #{idx + 1}
                      </span>
                      <span className="font-bold truncate">{c.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={isSortLockedForActor || idx === 0}
                        onClick={() => moveCompanyIdx(idx, -1)}
                        className="p-1 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={isSortLockedForActor || idx === effectiveCompanyOrder.length - 1}
                        onClick={() => moveCompanyIdx(idx, 1)}
                        className="p-1 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Section B: Product Sort Order Within Selected Company */}
            <div className="mi-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm">B. Product Order:</h3>
                  <select
                    value={sortCompanyName}
                    onChange={(e) => {
                      setSortCompanyName(e.target.value);
                      setProductOrderIds([]);
                    }}
                    className="mi-input py-1 font-bold"
                  >
                    {effectiveCompanyOrder.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  disabled={isSortLockedForActor || sortBusy || companyProductsSorted.length === 0}
                  onClick={async () => {
                    setSortBusy(true);
                    const res = await saveProductSortOrder(
                      companyProductsSorted.map((p, i) => ({ id: p.id, displayOrder: i + 1 })),
                      sortCompanyName
                    );
                    setSortBusy(false);
                    if (!res.success) onNotify(res.error || 'Product sort save failed', 'err');
                    else onNotify(`${sortCompanyName} के उत्पादों का क्रम सेव हो गया!`);
                  }}
                  className="mi-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <Save className="w-3.5 h-3.5" /> Save Product Order
                </button>
              </div>
              <div className="space-y-1.5 max-h-[440px] overflow-y-auto">
                {companyProductsSorted.length === 0 ? (
                  <p className="text-center py-6 text-[var(--erp-muted)]">
                    इस कंपनी में कोई सक्रिय उत्पाद नहीं है।
                  </p>
                ) : (
                  companyProductsSorted.map((p, idx) => (
                    <div
                      key={p.id}
                      draggable={!isSortLockedForActor}
                      onDragStart={() => setDragProdIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragProdIdx === null || dragProdIdx === idx) return;
                        const ids = companyProductsSorted.map((x) => x.id);
                        const [moved] = ids.splice(dragProdIdx, 1);
                        ids.splice(idx, 0, moved);
                        setProductOrderIds(ids);
                        setDragProdIdx(null);
                      }}
                      className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-3.5 h-3.5 text-[var(--erp-muted)] shrink-0" />
                        <span className="px-2 py-0.5 rounded bg-[#13A89E] text-white font-mono font-bold text-[10px]">
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold truncate">{p.name}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">
                            Stock: {p.currentAvailableUnits ?? 0} {p.unit}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={isSortLockedForActor || idx === 0}
                          onClick={() => moveProductIdx(idx, -1)}
                          className="p-1 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={isSortLockedForActor || idx === companyProductsSorted.length - 1}
                          onClick={() => moveProductIdx(idx, 1)}
                          className="p-1 rounded bg-[var(--erp-surface)] border border-[var(--erp-border)] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: STOCK ADJUSTMENTS LOG */}
      {subTab === 'STOCK_ADJUSTMENTS' && (
        <div className="mi-card p-4 space-y-3">
          <h3 className="font-bold text-sm">
            स्टॉक समायोजन ऑडिट रजिस्टर ({stockAdjustments.length})
          </h3>
          {stockAdjustments.length === 0 ? (
            <p className="text-center py-8 text-[var(--erp-muted)]">कोई स्टॉक समायोजन दर्ज नहीं है।</p>
          ) : (
            <div className="erp-table-wrap">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>Adj No / Date</th>
                    <th>Product</th>
                    <th>Type</th>
                    <th className="text-right">Qty</th>
                    <th className="text-right">Before → After</th>
                    <th>Reason</th>
                    <th>Actor</th>
                  </tr>
                </thead>
                <tbody>
                  {stockAdjustments.map((s) => (
                    <tr key={s.id}>
                      <td className="font-mono font-bold">
                        <div>{s.adjustmentNumber}</div>
                        <div className="text-[10px] text-[var(--erp-muted)]">
                          {s.createdAt.slice(0, 10)}
                        </div>
                      </td>
                      <td className="font-bold">{s.productName}</td>
                      <td>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                            s.adjustmentType === 'ADD'
                              ? 'bg-emerald-500/15 text-emerald-700'
                              : 'bg-rose-500/15 text-rose-700'
                          }`}
                        >
                          {s.adjustmentType}
                        </span>
                      </td>
                      <td className="text-right font-mono font-bold tabular-nums">
                        {s.quantityUnits}
                      </td>
                      <td className="text-right font-mono tabular-nums">
                        {s.previousUnits} → <strong>{s.newUnits}</strong>
                      </td>
                      <td>{s.reason}</td>
                      <td>{s.actorName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* MODAL: ADD / EDIT PRODUCT */}
      {prodModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingProd ? `Edit Product: ${editingProd.name}` : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setProdModalOpen(false)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-5 space-y-3">
              <div>
                <label className="block font-bold mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={prodForm.name}
                  onChange={(e) => setProdForm((p) => ({ ...p, name: e.target.value }))}
                  className="mi-input w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Company *</label>
                  <select
                    value={prodForm.company}
                    onChange={(e) => setProdForm((p) => ({ ...p, company: e.target.value }))}
                    className="mi-input w-full font-semibold"
                  >
                    {sortedCompaniesMaster.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">Unit *</label>
                  <input
                    type="text"
                    required
                    value={prodForm.unit}
                    onChange={(e) => setProdForm((p) => ({ ...p, unit: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Case Pack *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={prodForm.casePack}
                    onChange={(e) =>
                      setProdForm((p) => ({ ...p, casePack: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    className="mi-input w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Product Code</label>
                  <input
                    type="text"
                    value={prodForm.productCode}
                    onChange={(e) => setProdForm((p) => ({ ...p, productCode: e.target.value }))}
                    className="mi-input w-full font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Packing Details</label>
                <input
                  type="text"
                  value={prodForm.packingDetails}
                  onChange={(e) => setProdForm((p) => ({ ...p, packingDetails: e.target.value }))}
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button
                  type="button"
                  onClick={() => setProdModalOpen(false)}
                  className="mi-btn-outline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={prodBusy}
                  className="mi-btn-primary px-4 py-2 disabled:opacity-50"
                >
                  {prodBusy ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT COMPANY */}
      {compModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">
                {editingComp ? `Edit Company: ${editingComp.name}` : 'Add New Company'}
              </h3>
              <button
                type="button"
                onClick={() => setCompModalOpen(false)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveCompany} className="p-5 space-y-3">
              <div>
                <label className="block font-bold mb-1">Company Name *</label>
                <input
                  type="text"
                  required
                  value={compForm.name}
                  onChange={(e) => setCompForm((p) => ({ ...p, name: e.target.value }))}
                  className="mi-input w-full"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Code</label>
                  <input
                    type="text"
                    value={compForm.code}
                    onChange={(e) => setCompForm((p) => ({ ...p, code: e.target.value }))}
                    className="mi-input w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Status</label>
                  <select
                    value={compForm.status}
                    onChange={(e) =>
                      setCompForm((p) => ({ ...p, status: e.target.value as 'ACTIVE' | 'INACTIVE' }))
                    }
                    className="mi-input w-full"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Logo Upload / URL</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={compForm.logoUrl}
                    onChange={(e) => setCompForm((p) => ({ ...p, logoUrl: e.target.value }))}
                    placeholder="https://... or upload"
                    className="mi-input flex-1"
                  />
                  <label className="mi-btn-outline px-2.5 py-1.5 cursor-pointer shrink-0">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = async () => {
                          const res = await uploadMediaFile(
                            String(reader.result || ''),
                            file.name,
                            'GENERAL'
                          );
                          if (res.success && res.url) {
                            setCompForm((p) => ({ ...p, logoUrl: res.url! }));
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Description</label>
                <input
                  type="text"
                  value={compForm.description}
                  onChange={(e) => setCompForm((p) => ({ ...p, description: e.target.value }))}
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button
                  type="button"
                  onClick={() => setCompModalOpen(false)}
                  className="mi-btn-outline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={compBusy}
                  className="mi-btn-primary px-4 py-2 disabled:opacity-50"
                >
                  {compBusy ? 'Saving...' : 'Save Company'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: STOCK ADJUSTMENT */}
      {stockTargetProd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4">
          <div className="w-full max-w-md mi-card overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-[#142B3B] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Stock Adjust: {stockTargetProd.name}</h3>
              <button
                type="button"
                onClick={() => setStockTargetProd(null)}
                className="text-white/75 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSubmitStockAdjustment} className="p-5 space-y-3">
              <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] font-mono flex justify-between">
                <span>Current Available:</span>
                <strong>
                  {stockTargetProd.currentAvailableUnits ?? 0} {stockTargetProd.unit}
                </strong>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold mb-1">Adjustment Type</label>
                  <select
                    value={stockAdjType}
                    onChange={(e) => setStockAdjType(e.target.value as 'ADD' | 'LESS')}
                    className="mi-input w-full font-bold"
                  >
                    <option value="ADD">ADD (+ Stock)</option>
                    <option value="LESS">LESS (- Stock)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">
                    Quantity ({stockTargetProd.unit}) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={stockAdjQty || ''}
                    onChange={(e) => setStockAdjQty(Number(e.target.value) || 0)}
                    className="mi-input w-full font-mono font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Mandatory Reason *</label>
                <input
                  type="text"
                  required
                  value={stockAdjReason}
                  onChange={(e) => setStockAdjReason(e.target.value)}
                  placeholder="e.g., Physical audit count difference / Damage write-off..."
                  className="mi-input w-full"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Reference Note</label>
                <input
                  type="text"
                  value={stockAdjNote}
                  onChange={(e) => setStockAdjNote(e.target.value)}
                  className="mi-input w-full"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[var(--erp-border)]">
                <button
                  type="button"
                  onClick={() => setStockTargetProd(null)}
                  className="mi-btn-outline"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={stockAdjBusy}
                  className="mi-btn-primary px-4 py-2 disabled:opacity-50"
                >
                  {stockAdjBusy ? 'Applying...' : 'Confirm Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
