import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Save,
  ShieldCheck,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Building2,
  Package,
  RefreshCw,
  Users,
  IndianRupee,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { Product, ProductVisibilitySettings, VisibilityRoleFlags, VisibilityRoleKey } from '../../types';

const ROLES: Array<{ key: VisibilityRoleKey; label: string; short: string }> = [
  { key: 'SUPER_ADMIN', label: 'Super Admin', short: 'Super Admin' },
  { key: 'ADMIN', label: 'Admin', short: 'Admin' },
  { key: 'BILLER', label: 'Authorized Biller', short: 'Biller' },
  { key: 'SALESMAN', label: 'Salesman', short: 'Salesman' },
  { key: 'PACKER', label: 'Packer', short: 'Packer' },
  { key: 'DELIVERY_BOY', label: 'Delivery Boy', short: 'Delivery' },
  { key: 'RETAILER', label: 'Shopkeeper', short: 'Shopkeeper' },
  { key: 'DESIGN_MANAGER', label: 'Design Manager', short: 'Design Mgr' },
  { key: 'CUSTOM_EMPLOYEE', label: 'Custom Role', short: 'Custom' },
];

const VISIBILITY_FIELDS: Array<{
  key: keyof VisibilityRoleFlags;
  group: 'PRICE_AMOUNT' | 'CATALOG_STOCK';
  label: string;
  desc: string;
}> = [
  // Part 5 — 11 Independent Price & Amount Controls
  { key: 'showSellingRate', group: 'PRICE_AMOUNT', label: '1. Selling Rate', desc: 'Product catalog selling price' },
  { key: 'showPurchaseRate', group: 'PRICE_AMOUNT', label: '2. Purchase / Cost Rate', desc: 'Cost & margin rate (Admin/Super Admin)' },
  { key: 'showOrderItemAmount', group: 'PRICE_AMOUNT', label: '3. Order Item Amount', desc: 'Line item qty x rate totals' },
  { key: 'showEstimatedOrderTotal', group: 'PRICE_AMOUNT', label: '4. Estimated Order Total', desc: 'Order booking value summary' },
  { key: 'showFinalInvoiceAmount', group: 'PRICE_AMOUNT', label: '5. Final Invoice Amount', desc: 'Order bill / invoice value' },
  { key: 'showBusyInvoiceAmountRef', group: 'PRICE_AMOUNT', label: '6. BUSY Invoice Amount Ref', desc: 'BUSY Enterprises 21 ref amount' },
  { key: 'showDiscount', group: 'PRICE_AMOUNT', label: '7. Discount & Scheme Value', desc: 'Trade discount & slab value' },
  { key: 'showCollectionAmount', group: 'PRICE_AMOUNT', label: '8. Collection / Due Summary', desc: 'Collection & due balance views' },
  { key: 'showPaymentAmount', group: 'PRICE_AMOUNT', label: '9. Payment Entry Amount', desc: 'Online/offline payment amounts' },
  { key: 'showExportPriceInfo', group: 'PRICE_AMOUNT', label: '10. Export CSV Price Info', desc: 'Price columns in CSV/Excel exports' },
  { key: 'showPrintPriceInfo', group: 'PRICE_AMOUNT', label: '11. Print Slip Price Info', desc: 'Rates & totals on printed slips' },

  // Catalog & Inventory Controls
  { key: 'showMrp', group: 'CATALOG_STOCK', label: 'Printed MRP', desc: 'Product pack MRP price' },
  { key: 'showStock', group: 'CATALOG_STOCK', label: 'Godown Stock Level', desc: 'Min/Reserved/Current cases' },
  { key: 'showAvailableQuantity', group: 'CATALOG_STOCK', label: 'Available Qty', desc: 'Godown available case count' },
  { key: 'showSchemeBenefit', group: 'CATALOG_STOCK', label: 'Scheme Benefit Tag', desc: 'Free item & slab offer tags' },
  { key: 'showSkuCode', group: 'CATALOG_STOCK', label: 'SKU / Barcode', desc: 'Product code & barcode' },
  { key: 'showCartonQuantity', group: 'CATALOG_STOCK', label: 'Carton Quantity', desc: 'Case pack / outer carton size' },
  { key: 'showLoosePieceQuantity', group: 'CATALOG_STOCK', label: 'Loose Pieces', desc: 'Loose piece breakdown' },
];

const makeEmptyFlags = (): VisibilityRoleFlags => ({
  showStock: false,
  showPurchaseRate: false,
  showSellingRate: false,
  showMrp: false,
  showDiscount: false,
  showSchemeBenefit: false,
  showSkuCode: false,
  showAvailableQuantity: false,
  showCartonQuantity: true,
  showLoosePieceQuantity: false,
  showOrderItemAmount: false,
  showEstimatedOrderTotal: false,
  showFinalInvoiceAmount: false,
  showBusyInvoiceAmountRef: false,
  showCollectionAmount: false,
  showPaymentAmount: false,
  showExportPriceInfo: false,
  showPrintPriceInfo: false,
});

const DEFAULT_MATRIX: Record<VisibilityRoleKey, VisibilityRoleFlags> = {
  SUPER_ADMIN: {
    showStock: true, showPurchaseRate: true, showSellingRate: true, showMrp: true, showDiscount: true,
    showSchemeBenefit: true, showSkuCode: true, showAvailableQuantity: true, showCartonQuantity: true,
    showLoosePieceQuantity: true, showOrderItemAmount: true, showEstimatedOrderTotal: true,
    showFinalInvoiceAmount: true, showBusyInvoiceAmountRef: true, showCollectionAmount: true,
    showPaymentAmount: true, showExportPriceInfo: true, showPrintPriceInfo: true,
  },
  ADMIN: {
    showStock: true, showPurchaseRate: true, showSellingRate: true, showMrp: true, showDiscount: true,
    showSchemeBenefit: true, showSkuCode: true, showAvailableQuantity: true, showCartonQuantity: true,
    showLoosePieceQuantity: true, showOrderItemAmount: true, showEstimatedOrderTotal: true,
    showFinalInvoiceAmount: true, showBusyInvoiceAmountRef: true, showCollectionAmount: true,
    showPaymentAmount: true, showExportPriceInfo: true, showPrintPriceInfo: true,
  },
  BILLER: {
    showStock: true, showPurchaseRate: false, showSellingRate: true, showMrp: true, showDiscount: true,
    showSchemeBenefit: true, showSkuCode: true, showAvailableQuantity: true, showCartonQuantity: true,
    showLoosePieceQuantity: true, showOrderItemAmount: true, showEstimatedOrderTotal: true,
    showFinalInvoiceAmount: true, showBusyInvoiceAmountRef: true, showCollectionAmount: true,
    showPaymentAmount: true, showExportPriceInfo: true, showPrintPriceInfo: true,
  },
  SALESMAN: {
    showStock: true, showPurchaseRate: false, showSellingRate: true, showMrp: true, showDiscount: true,
    showSchemeBenefit: true, showSkuCode: true, showAvailableQuantity: true, showCartonQuantity: true,
    showLoosePieceQuantity: true, showOrderItemAmount: true, showEstimatedOrderTotal: true,
    showFinalInvoiceAmount: false, showBusyInvoiceAmountRef: false, showCollectionAmount: true,
    showPaymentAmount: true, showExportPriceInfo: false, showPrintPriceInfo: false,
  },
  PACKER: {
    ...makeEmptyFlags(),
    showStock: true,
    showSkuCode: true,
    showAvailableQuantity: true,
    showCartonQuantity: true,
    showLoosePieceQuantity: true,
  },
  DELIVERY_BOY: {
    ...makeEmptyFlags(),
    showSkuCode: true,
    showCartonQuantity: true,
    showLoosePieceQuantity: true,
    showCollectionAmount: true,
    showPaymentAmount: true,
  },
  RETAILER: {
    ...makeEmptyFlags(),
    showSchemeBenefit: true,
    showSkuCode: true,
    showCartonQuantity: true,
  },
  DESIGN_MANAGER: {
    ...makeEmptyFlags(),
    showSchemeBenefit: true,
    showSkuCode: true,
    showCartonQuantity: true,
  },
  CUSTOM_EMPLOYEE: {
    ...makeEmptyFlags(),
    showSkuCode: true,
  },
};

const isServerRestrictedField = (role: VisibilityRoleKey, field: keyof VisibilityRoleFlags): boolean => {
  if (role === 'RETAILER') {
    return field === 'showStock' || field === 'showPurchaseRate' || field === 'showAvailableQuantity';
  }
  if (role === 'PACKER' || role === 'DESIGN_MANAGER') {
    return (
      field === 'showPurchaseRate' ||
      field === 'showSellingRate' ||
      field === 'showOrderItemAmount' ||
      field === 'showEstimatedOrderTotal' ||
      field === 'showFinalInvoiceAmount' ||
      field === 'showBusyInvoiceAmountRef' ||
      field === 'showDiscount' ||
      field === 'showCollectionAmount' ||
      field === 'showPaymentAmount' ||
      field === 'showExportPriceInfo' ||
      field === 'showPrintPriceInfo'
    );
  }
  if (role === 'DELIVERY_BOY') {
    return field === 'showPurchaseRate' || field === 'showSellingRate';
  }
  return false;
};

export const AdminProductVisibilityTab: React.FC = () => {
  const {
    products,
    users,
    productVisibilitySettings,
    updateProductVisibility,
    previewProductVisibility,
    toggleEmployeeStockPermission,
  } = useApp();

  const salesmen = useMemo(() => users.filter((u) => u.role === 'SALESMAN'), [users]);
  const [stockToggleBusyId, setStockToggleBusyId] = useState<string | null>(null);
  const [fieldGroupFilter, setFieldGroupFilter] = useState<'ALL' | 'PRICE_AMOUNT' | 'CATALOG_STOCK'>('ALL');

  const [draft, setDraft] = useState<ProductVisibilitySettings>(() => ({
    roleDefaults: { ...DEFAULT_MATRIX, ...(productVisibilitySettings?.roleDefaults || {}) },
    productOverrides: productVisibilitySettings?.productOverrides || {},
    companyOverrides: productVisibilitySettings?.companyOverrides || {},
  }));

  const [overrideScope, setOverrideScope] = useState<'COMPANY' | 'PRODUCT'>('PRODUCT');
  const [selectedCompany, setSelectedCompany] = useState<string>('');
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [overrideRole, setOverrideRole] = useState<VisibilityRoleKey>('RETAILER');

  const [previewRole, setPreviewRole] = useState<VisibilityRoleKey>('RETAILER');
  const [previewData, setPreviewData] = useState<{
    roleKey: VisibilityRoleKey;
    defaultFlags: VisibilityRoleFlags;
    flagsByProduct: Record<string, VisibilityRoleFlags>;
    products: Product[];
  } | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (productVisibilitySettings) {
      const mergedDefaults = { ...DEFAULT_MATRIX };
      (Object.keys(DEFAULT_MATRIX) as VisibilityRoleKey[]).forEach((r) => {
        mergedDefaults[r] = {
          ...DEFAULT_MATRIX[r],
          ...(productVisibilitySettings.roleDefaults?.[r] || {}),
        };
      });
      setDraft({
        roleDefaults: mergedDefaults,
        productOverrides: productVisibilitySettings.productOverrides || {},
        companyOverrides: productVisibilitySettings.companyOverrides || {},
      });
    }
  }, [productVisibilitySettings]);

  const companies = useMemo(
    () => Array.from(new Set(products.map((p) => p.company || '').filter(Boolean))).sort(),
    [products]
  );

  useEffect(() => {
    if (!selectedCompany && companies.length > 0) setSelectedCompany(companies[0]);
    if (!selectedProductId && products.length > 0) setSelectedProductId(products[0].id);
  }, [companies, products, selectedCompany, selectedProductId]);

  const loadPreview = async (role: VisibilityRoleKey) => {
    setPreviewLoading(true);
    const data = await previewProductVisibility(role);
    setPreviewLoading(false);
    if (data) setPreviewData(data);
  };

  useEffect(() => {
    void loadPreview(previewRole);
  }, [previewRole]);

  const visibleFields = useMemo(
    () =>
      fieldGroupFilter === 'ALL'
        ? VISIBILITY_FIELDS
        : VISIBILITY_FIELDS.filter((f) => f.group === fieldGroupFilter),
    [fieldGroupFilter]
  );

  const toggleRoleField = (role: VisibilityRoleKey, field: keyof VisibilityRoleFlags) => {
    if (isServerRestrictedField(role, field)) return;
    setDraft((prev) => ({
      ...prev,
      roleDefaults: {
        ...prev.roleDefaults,
        [role]: {
          ...(prev.roleDefaults[role] || makeEmptyFlags()),
          [field]: !prev.roleDefaults[role]?.[field],
        },
      },
    }));
  };

  const applyPresetToShopkeeper = (hideAllPrices: boolean) => {
    setDraft((prev) => ({
      ...prev,
      roleDefaults: {
        ...prev.roleDefaults,
        RETAILER: {
          ...(prev.roleDefaults.RETAILER || makeEmptyFlags()),
          showSellingRate: !hideAllPrices,
          showMrp: !hideAllPrices,
          showDiscount: !hideAllPrices,
          showOrderItemAmount: !hideAllPrices,
          showEstimatedOrderTotal: !hideAllPrices,
          showFinalInvoiceAmount: !hideAllPrices,
          showBusyInvoiceAmountRef: !hideAllPrices,
          showCollectionAmount: !hideAllPrices,
          showPaymentAmount: !hideAllPrices,
          showExportPriceInfo: !hideAllPrices,
          showPrintPriceInfo: !hideAllPrices,
        },
      },
    }));
  };

  const currentOverrideObj: Partial<VisibilityRoleFlags> = useMemo(() => {
    if (overrideScope === 'COMPANY') {
      return draft.companyOverrides?.[selectedCompany]?.[overrideRole] || {};
    }
    return draft.productOverrides?.[selectedProductId]?.[overrideRole] || {};
  }, [draft, overrideScope, selectedCompany, selectedProductId, overrideRole]);

  const effectiveOverrideFlags: VisibilityRoleFlags = useMemo(() => {
    const base = draft.roleDefaults[overrideRole] || makeEmptyFlags();
    return { ...base, ...currentOverrideObj };
  }, [draft.roleDefaults, overrideRole, currentOverrideObj]);

  const toggleScopedOverride = (field: keyof VisibilityRoleFlags) => {
    if (isServerRestrictedField(overrideRole, field)) return;
    const currentVal = Boolean(effectiveOverrideFlags[field]);
    if (overrideScope === 'COMPANY') {
      if (!selectedCompany) return;
      setDraft((prev) => ({
        ...prev,
        companyOverrides: {
          ...prev.companyOverrides,
          [selectedCompany]: {
            ...(prev.companyOverrides?.[selectedCompany] || {}),
            [overrideRole]: {
              ...(prev.companyOverrides?.[selectedCompany]?.[overrideRole] || {}),
              [field]: !currentVal,
            },
          },
        },
      }));
    } else {
      if (!selectedProductId) return;
      setDraft((prev) => ({
        ...prev,
        productOverrides: {
          ...prev.productOverrides,
          [selectedProductId]: {
            ...(prev.productOverrides?.[selectedProductId] || {}),
            [overrideRole]: {
              ...(prev.productOverrides?.[selectedProductId]?.[overrideRole] || {}),
              [field]: !currentVal,
            },
          },
        },
      }));
    }
  };

  const clearScopedOverride = () => {
    if (overrideScope === 'COMPANY' && selectedCompany) {
      setDraft((prev) => {
        const nextComp = { ...(prev.companyOverrides || {}) };
        if (nextComp[selectedCompany]) {
          const roleMap = { ...nextComp[selectedCompany] };
          delete roleMap[overrideRole];
          if (Object.keys(roleMap).length === 0) delete nextComp[selectedCompany];
          else nextComp[selectedCompany] = roleMap;
        }
        return { ...prev, companyOverrides: nextComp };
      });
    } else if (overrideScope === 'PRODUCT' && selectedProductId) {
      setDraft((prev) => {
        const nextProd = { ...(prev.productOverrides || {}) };
        if (nextProd[selectedProductId]) {
          const roleMap = { ...nextProd[selectedProductId] };
          delete roleMap[overrideRole];
          if (Object.keys(roleMap).length === 0) delete nextProd[selectedProductId];
          else nextProd[selectedProductId] = roleMap;
        }
        return { ...prev, productOverrides: nextProd };
      });
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg(null);
    const res = await updateProductVisibility(draft);
    setSaving(false);
    if (!res.success) {
      setStatusMsg({ type: 'err', text: res.error || 'Failed to save visibility settings' });
      return;
    }
    setStatusMsg({
      type: 'ok',
      text: 'सभी 11 Price/Amount व Stock Visibility नियम सुरक्षित हो गए! Backend API भी इन्हें सख्ती से लागू करेगा।',
    });
    void loadPreview(previewRole);
  };

  return (
    <div className="space-y-6">
      <div className="mi-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="text-base sm:text-lg font-bold flex items-center gap-2 text-[var(--erp-text)]">
            <IndianRupee className="w-5 h-5 text-[#13A89E]" />
            <span>Product Price, Amount & Stock Visibility Manager (Server + UI Enforced)</span>
          </h3>
          <p className="text-xs text-[var(--erp-muted)] mt-1">
            प्रत्येक Role के लिए सभी 11 मूल्य/राशि फ़ील्ड्स (Selling Rate, Purchase Rate, Order/Invoice/Collection Amounts, Print/Export Prices) और Stock/SKU नियंत्रित करें।
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => applyPresetToShopkeeper(true)}
            className="mi-btn-outline px-3 py-2 text-xs"
          >
            Hide All Prices from Shopkeeper
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="mi-btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Visibility Matrix'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            statusMsg.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          {statusMsg.text}
        </div>
      )}

      {/* 1. Role-wise Matrix */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h4 className="font-bold text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#13A89E]" /> 1. Role-wise Default Visibility Matrix
            </h4>
            <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">
              VIEW = API + UI दोनों में दिखेगा · HIDE = API से हटेगा · RESTRICTED = सुरक्षा नियम द्वारा लॉक
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['ALL', `All (${VISIBILITY_FIELDS.length})`],
                ['PRICE_AMOUNT', '11 Price & Amount Controls'],
                ['CATALOG_STOCK', 'Stock & Specs'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFieldGroupFilter(k)}
                className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  fieldGroupFilter === k ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Stacked Cards */}
        <div className="md:hidden space-y-3">
          {visibleFields.map((f) => (
            <div key={f.key} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-3 space-y-2.5">
              <div>
                <div className="font-bold text-xs">{f.label}</div>
                <div className="text-[11px] text-[var(--erp-muted)]">{f.desc}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {ROLES.map((r) => {
                  const checked = Boolean(draft.roleDefaults[r.key]?.[f.key]);
                  const locked = isServerRestrictedField(r.key, f.key);
                  return (
                    <button
                      key={r.key}
                      type="button"
                      disabled={locked}
                      onClick={() => toggleRoleField(r.key, f.key)}
                      className={`min-h-[42px] px-2.5 py-1.5 rounded-lg text-left border transition flex flex-col justify-center cursor-pointer ${
                        locked
                          ? 'bg-slate-200/70 dark:bg-slate-800/70 text-[var(--erp-muted)] border-[var(--erp-border)] cursor-not-allowed'
                          : checked
                          ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:text-emerald-300'
                          : 'bg-rose-500/10 text-rose-700 border-rose-500/30 dark:text-rose-300'
                      }`}
                    >
                      <span className="text-[10px] font-semibold opacity-80 truncate">{r.short}</span>
                      <span className="text-[11px] font-bold">
                        {locked ? 'RESTRICTED' : checked ? 'VIEW' : 'HIDE'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="hidden md:block erp-table-wrap">
          <table className="w-full text-xs border-collapse min-w-[960px]">
            <thead>
              <tr className="border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)]">
                <th className="text-left p-2.5 font-bold">Permission Control</th>
                {ROLES.map((r) => (
                  <th key={r.key} className="text-center p-2 font-bold text-[11px] text-[var(--erp-text)]">
                    {r.short}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleFields.map((f) => (
                <tr key={f.key} className="border-b border-[var(--erp-border)] hover:bg-[var(--erp-surface-2)]/60">
                  <td className="p-2.5">
                    <div className="font-semibold text-[var(--erp-text)]">{f.label}</div>
                    <div className="text-[10px] text-[var(--erp-muted)]">{f.desc}</div>
                  </td>
                  {ROLES.map((r) => {
                    const checked = Boolean(draft.roleDefaults[r.key]?.[f.key]);
                    const locked = isServerRestrictedField(r.key, f.key);
                    return (
                      <td key={r.key} className="p-1.5 text-center">
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => toggleRoleField(r.key, f.key)}
                          title={locked ? 'Security Invariant: Restricted on Server' : `${r.label}: ${f.label}`}
                          className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer inline-flex items-center gap-1 ${
                            locked
                              ? 'bg-slate-200/70 dark:bg-slate-800/70 text-[var(--erp-muted)] border-[var(--erp-border)] cursor-not-allowed'
                              : checked
                              ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40 dark:text-emerald-300'
                              : 'bg-rose-500/10 text-rose-700 border-rose-500/30 dark:text-rose-300'
                          }`}
                        >
                          {locked && <Lock className="w-2.5 h-2.5" />}
                          {locked ? 'RESTRICTED' : checked ? 'VIEW' : 'HIDE'}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Company & Product Specific Overrides */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h4 className="font-bold text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#E5B86B]" /> 2. Product-wise & Company-wise Role Overrides
            </h4>
            <p className="text-[11px] text-[var(--erp-muted)]">
              किसी विशेष Product या Company के लिए Role के डिफ़ॉल्ट नियम को Override करें।
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOverrideScope('PRODUCT')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                overrideScope === 'PRODUCT' ? 'bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)]'
              }`}
            >
              <Package className="w-3.5 h-3.5" /> Product-wise
            </button>
            <button
              type="button"
              onClick={() => setOverrideScope('COMPANY')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                overrideScope === 'COMPANY' ? 'bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)]'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" /> Company-wise
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-bold mb-1">
              {overrideScope === 'PRODUCT' ? 'Select Product' : 'Select Company / Brand'}
            </label>
            {overrideScope === 'PRODUCT' ? (
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="mi-input w-full"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.company})
                  </option>
                ))}
              </select>
            ) : (
              <select
                value={selectedCompany}
                onChange={(e) => setSelectedCompany(e.target.value)}
                className="mi-input w-full"
              >
                {companies.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-bold mb-1">Target Role</label>
            <select
              value={overrideRole}
              onChange={(e) => setOverrideRole(e.target.value as VisibilityRoleKey)}
              className="mi-input w-full"
            >
              {ROLES.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={clearScopedOverride}
              className="mi-btn-outline px-3 py-2 text-xs text-rose-600"
            >
              Reset Override to Role Default
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
          {VISIBILITY_FIELDS.map((f) => {
            const isOverridden = currentOverrideObj[f.key] !== undefined;
            const val = Boolean(effectiveOverrideFlags[f.key]);
            const locked = isServerRestrictedField(overrideRole, f.key);
            return (
              <button
                key={f.key}
                type="button"
                disabled={locked}
                onClick={() => toggleScopedOverride(f.key)}
                className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                  locked
                    ? 'opacity-50 bg-slate-100 dark:bg-slate-800 border-[var(--erp-border)] cursor-not-allowed'
                    : isOverridden
                    ? 'border-[#E5B86B] bg-[#E5B86B]/15'
                    : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-bold truncate">{f.label}</span>
                  {val ? <Eye className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 text-rose-500 shrink-0" />}
                </div>
                <div className="text-[10px] mt-1 font-semibold">
                  {locked ? 'RESTRICTED' : val ? 'VIEW' : 'HIDE'} {isOverridden ? '(Override)' : ''}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Live Preview As Role (Real Server-Sanitized Catalog Inspector) */}
      <div className="mi-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="font-bold text-sm flex items-center gap-2">
              <Eye className="w-4 h-4 text-emerald-600" /> 3. Live API Payload Audit (Preview As Role)
            </h4>
            <p className="text-[11px] text-[var(--erp-muted)]">
              सेव की गई सेटिंग्स के अनुसार Backend API इस Role को कौन-सा फ़ील्ड भेजता है और कौन-सा सर्वर स्तर पर STRIP करता है:
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={previewRole}
              onChange={(e) => setPreviewRole(e.target.value as VisibilityRoleKey)}
              className="mi-input text-xs font-bold"
            >
              {ROLES.map((r) => (
                <option key={r.key} value={r.key}>
                  Preview as: {r.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void loadPreview(previewRole)}
              className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${previewLoading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>

        {previewData?.defaultFlags && (
          <div className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-[11px]">
            <div>
              Order Item Amt: <strong>{previewData.defaultFlags.showOrderItemAmount ? 'VIEW' : 'HIDDEN'}</strong>
            </div>
            <div>
              Est. Order Total: <strong>{previewData.defaultFlags.showEstimatedOrderTotal ? 'VIEW' : 'HIDDEN'}</strong>
            </div>
            <div>
              Invoice Amt: <strong>{previewData.defaultFlags.showFinalInvoiceAmount ? 'VIEW' : 'HIDDEN'}</strong>
            </div>
            <div>
              BUSY Ref Amt: <strong>{previewData.defaultFlags.showBusyInvoiceAmountRef ? 'VIEW' : 'HIDDEN'}</strong>
            </div>
            <div>
              Payment Amt: <strong>{previewData.defaultFlags.showPaymentAmount ? 'VIEW' : 'HIDDEN'}</strong>
            </div>
            <div>
              Print/Export Price:{' '}
              <strong>{previewData.defaultFlags.showPrintPriceInfo || previewData.defaultFlags.showExportPriceInfo ? 'VIEW' : 'HIDDEN'}</strong>
            </div>
          </div>
        )}

        <div className="erp-table-wrap max-h-80">
          <table className="w-full mi-table text-xs">
            <thead className="sticky top-0">
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th className="text-right">Purchase Rate</th>
                <th className="text-right">Selling Rate</th>
                <th className="text-right">MRP</th>
                <th className="text-right">Stock Cases</th>
                <th className="text-right">Case Pack</th>
              </tr>
            </thead>
            <tbody>
              {(previewData?.products || []).slice(0, 12).map((p) => (
                <tr key={p.id}>
                  <td className="font-semibold">
                    {p.name} <span className="text-[10px] text-[var(--erp-muted)]">({p.company})</span>
                  </td>
                  <td className="font-mono">{p.productCode ?? <span className="text-rose-500">STRIPPED</span>}</td>
                  <td className="text-right font-mono tabular-nums">
                    {p.purchaseRate !== undefined ? `₹${p.purchaseRate}` : <span className="text-rose-500">STRIPPED</span>}
                  </td>
                  <td className="text-right font-mono tabular-nums">
                    {(p.sellingRate ?? p.ratePerUnit) !== undefined ? `₹${p.sellingRate ?? p.ratePerUnit}` : <span className="text-rose-500">STRIPPED</span>}
                  </td>
                  <td className="text-right font-mono tabular-nums">
                    {p.mrp !== undefined ? `₹${p.mrp}` : <span className="text-rose-500">STRIPPED</span>}
                  </td>
                  <td className="text-right font-mono tabular-nums">
                    {p.stockCases !== undefined ? `${p.stockCases} cs` : <span className="text-rose-500">STRIPPED</span>}
                  </td>
                  <td className="text-right font-mono tabular-nums">{p.casePack}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Per-Salesman Stock Visibility Permission */}
      <div className="mi-card p-5 space-y-3">
        <div>
          <h4 className="font-bold text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-[#E5B86B]" /> 4. Salesman-wise Stock Visibility Permission
          </h4>
          <p className="text-[11px] text-[var(--erp-muted)]">
            प्रत्येक Salesman के लिए Stock Quantity Visibility अलग से ON/OFF करें (Backend API द्वारा लागू)।
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {salesmen.map((s) => {
            const enabled = s.viewStockEnabled !== false;
            return (
              <div
                key={s.id}
                className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{s.name}</div>
                  <div className="text-[11px] font-mono text-[var(--erp-muted)]">
                    {s.employeeId || s.username || s.phone}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={stockToggleBusyId === s.id}
                  onClick={async () => {
                    setStockToggleBusyId(s.id);
                    const res = await toggleEmployeeStockPermission(s.id, !enabled);
                    setStockToggleBusyId(null);
                    if (res.success) {
                      setStatusMsg({
                        type: 'ok',
                        text: `${s.name} के लिए Stock Visibility ${!enabled ? 'ENABLE' : 'DISABLE'} की गई।`,
                      });
                    } else {
                      setStatusMsg({ type: 'err', text: res.error || 'Permission update failed' });
                    }
                  }}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer shrink-0 ${
                    enabled
                      ? 'bg-emerald-500/15 text-emerald-700 border-emerald-500/40'
                      : 'bg-rose-500/10 text-rose-700 border-rose-500/30'
                  }`}
                >
                  {stockToggleBusyId === s.id ? 'Updating...' : enabled ? 'STOCK VISIBLE' : 'STOCK HIDDEN'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
