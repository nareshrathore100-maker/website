import React, { useMemo, useState } from 'react';
import {
  Package,
  Plus,
  Edit,
  Trash2,
  Search,
  X,
  Save,
  AlertTriangle,
  Building,
  Image as ImageIcon,
  Sparkles,
  Copy,
  Archive,
  RotateCcw,
  Upload,
  Download,
  Camera,
  FolderTree,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  isAdminRole,
  type BrandConfig,
  type CompanyMasterRecord,
  type Product,
  type ProductAvailability,
  type ProductCategoryConfig,
} from '../../types';
import { SafeImage } from '../common/SafeImage';
import { ImageUploadCropModal } from '../common/ImageUploadCropModal';
import { BulkImportModal } from '../common/BulkImportModal';
import { exportRowsToExcel } from '../../utils/excelImportExport';

type ProductsSubTab = 'ITEMS' | 'COMPANIES' | 'CATEGORIES' | 'BRANDS';

export const AdminProductsTab: React.FC = () => {
  const {
    currentUser,
    products,
    companies,
    productCategories,
    brands,
    effectiveProductVisibility,
    addProduct,
    updateProduct,
    updateProductAvailability,
    deleteProduct,
    duplicateProduct,
    archiveProduct,
    bulkToggleProductStatus,
    bulkUpdateProductImages,
    createCompanyMaster,
    updateCompanyMaster,
    toggleCompanyStatus,
    createProductCategory,
    updateProductCategory,
    deleteProductCategory,
    createBrand,
    updateBrand,
    deleteBrand,
  } = useApp();

  const canBulkItemImport =
    isAdminRole(currentUser.role) || (currentUser.role === 'BILLER' && currentUser.billerPermissions?.bulkItemImport === true);

  const visFlags = effectiveProductVisibility?.defaultFlags;
  const canSeeSellingRate = visFlags ? Boolean(visFlags.showSellingRate) : true;
  const canSeePurchaseRate = visFlags ? Boolean(visFlags.showPurchaseRate) : true;

  const [subTab, setSubTab] = useState<ProductsSubTab>('ITEMS');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCompanyFilter, setSelectedCompanyFilter] = useState('ALL');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('ALL');
  const [archiveFilter, setArchiveFilter] = useState<'ACTIVE' | 'ARCHIVED' | 'ALL'>('ACTIVE');
  const [groupByCompany, setGroupByCompany] = useState(false);

  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Company Master Tab + Inline Quick-Add State
  const [editingCompany, setEditingCompany] = useState<CompanyMasterRecord | null>(null);
  const [companyForm, setCompanyForm] = useState({
    name: '',
    code: '',
    hindiName: '',
    description: '',
    status: 'ACTIVE' as 'ACTIVE' | 'INACTIVE',
  });
  const [companySearch, setCompanySearch] = useState('');
  const [showInlineNewCompany, setShowInlineNewCompany] = useState(false);
  const [inlineCompanyName, setInlineCompanyName] = useState('');
  const [inlineCompanyCode, setInlineCompanyCode] = useState('');
  const [inlineCompanyBusy, setInlineCompanyBusy] = useState(false);
  const [inlineCompanyError, setInlineCompanyError] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTargetProduct, setDeleteTargetProduct] = useState<Product | null>(null);

  // Image Cropper Modal state
  const [cropTarget, setCropTarget] = useState<{
    mode: 'MAIN' | 'ADDITIONAL' | 'BULK_ROW' | 'CATEGORY' | 'BRAND';
    rowId?: string;
    initialUrl?: string;
  } | null>(null);

  // Bulk Image Modal
  const [showBulkImageModal, setShowBulkImageModal] = useState(false);
  const [bulkDrafts, setBulkDrafts] = useState<Record<string, { imageUrl: string; isNewLaunch: boolean }>>({});
  const [bulkSaving, setBulkSaving] = useState(false);

  // Bulk Import Modal & Multi-select
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [bulkStatusBusy, setBulkStatusBusy] = useState(false);

  // Category Form State
  const [editingCategory, setEditingCategory] = useState<ProductCategoryConfig | null>(null);
  const [catForm, setCatForm] = useState({
    code: '',
    name: '',
    hindiName: '',
    description: '',
    imageUrl: '',
    displayOrder: 1,
    showOnWebsite: true,
    isActive: true,
  });

  // Brand Form State
  const [editingBrand, setEditingBrand] = useState<BrandConfig | null>(null);
  const [brandForm, setBrandForm] = useState({
    name: '',
    companyName: '',
    tagline: '',
    logoUrl: '',
    displayOrder: 1,
    showOnWebsite: true,
    isActive: true,
  });

  // Product Form State
  const [formData, setFormData] = useState({
    name: '',
    hindiName: '',
    company: '',
    category: 'EDIBLE_OIL' as Product['category'],
    unit: 'Carton',
    looseUnit: 'Pcs',
    casePack: 10,
    packingSize: '',
    packingDetails: '',
    sellingRate: 0,
    purchaseRate: 0,
    mrp: 0,
    stockCases: 50,
    minStockCases: 10,
    godownLocation: 'Main Godown',
    availability: 'AVAILABLE' as ProductAvailability,
    isActive: true,
    productCode: '',
    barcode: '',
    description: '',
    imageUrl: '',
    additionalImages: [] as string[],
    displayOrder: 100,
    isNewLaunch: false,
    showOnWebsite: true,
    showToShopkeeper: true,
    showToSalesman: true,
    showToPacker: true,
  });

  const activeCompanyRecords = useMemo(() => {
    return (companies || [])
      .filter((c) => c.status === 'ACTIVE')
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [companies]);

  const companyList = useMemo(() => {
    const set = new Set<string>();
    (companies || []).forEach((c) => {
      if (c.name) set.add(c.name);
    });
    products.forEach((p) => {
      if (p.company) set.add(p.company);
      if (p.brand) set.add(p.brand);
    });
    brands.forEach((b) => {
      if (b.name) set.add(b.name);
    });
    return Array.from(set).sort();
  }, [companies, products, brands]);

  const categoryOptions = useMemo(() => {
    const base = [
      { code: 'EDIBLE_OIL', name: 'Edible Oil' },
      { code: 'GHEE', name: 'Desi Ghee & Fats' },
      { code: 'SPICES', name: 'Spices & Masala' },
      { code: 'BEVERAGES', name: 'Beverages' },
      { code: 'CONFECTIONERY', name: 'Confectionery & Cups' },
      { code: 'GRAINS', name: 'Grains & Staples' },
      { code: 'PAPER_CUPS', name: 'Paper Cups & Packaging' },
      { code: 'NOODLES_SNACKS', name: 'Noodles & Snacks' },
      { code: 'POOJA_HOME', name: 'Pooja & Home Care' },
    ];
    const map = new Map<string, string>();
    base.forEach((b) => map.set(b.code, b.name));
    productCategories.forEach((c) => map.set(c.code, c.name));
    return Array.from(map.entries()).map(([code, name]) => ({ code, name }));
  }, [productCategories]);

  const openAddModal = () => {
    setFormData({
      name: '',
      hindiName: '',
      company: companyList[0] || 'Monika Industries',
      category: categoryOptions[0]?.code || 'EDIBLE_OIL',
      unit: 'Carton',
      looseUnit: 'Pcs',
      casePack: 10,
      packingSize: '10 Pcs / Carton',
      packingDetails: '10 Pcs / Carton',
      sellingRate: 0,
      purchaseRate: 0,
      mrp: 0,
      stockCases: 100,
      minStockCases: 10,
      godownLocation: 'Main Godown',
      availability: 'AVAILABLE',
      isActive: true,
      productCode: '',
      barcode: '',
      description: '',
      imageUrl: '',
      additionalImages: [],
      displayOrder: products.length + 1,
      isNewLaunch: false,
      showOnWebsite: true,
      showToShopkeeper: true,
      showToSalesman: true,
      showToPacker: true,
    });
    setShowAddModal(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setFormData({
      name: p.name,
      hindiName: p.hindiName || '',
      company: p.company || p.brand || '',
      category: p.category,
      unit: p.unit,
      looseUnit: p.looseUnit || 'Pcs',
      casePack: p.casePack || 1,
      packingSize: p.packingSize || p.packingDetails || '',
      packingDetails: p.packingDetails || p.packingSize || '',
      sellingRate: p.sellingRate ?? p.ratePerUnit ?? 0,
      purchaseRate: p.purchaseRate ?? 0,
      mrp: p.mrp ?? 0,
      stockCases: p.stockCases ?? 0,
      minStockCases: p.minStockCases ?? 10,
      godownLocation: p.godownLocation || 'Main Godown',
      availability: p.availability || 'AVAILABLE',
      isActive: p.isActive !== false,
      productCode: p.productCode || '',
      barcode: p.barcode || '',
      description: p.description || '',
      imageUrl: p.imageUrl || '',
      additionalImages: p.additionalImages || [],
      displayOrder: p.displayOrder ?? 100,
      isNewLaunch: Boolean(p.isNewLaunch),
      showOnWebsite: p.showOnWebsite !== false,
      showToShopkeeper: p.showToShopkeeper !== false,
      showToSalesman: p.showToSalesman !== false,
      showToPacker: p.showToPacker !== false,
    });
  };

  const buildPayload = () => ({
    name: formData.name.trim(),
    hindiName: formData.hindiName.trim() || formData.name.trim(),
    company: formData.company.trim(),
    brand: formData.company.trim(),
    category: formData.category,
    unit: formData.unit.trim() || 'Carton',
    looseUnit: formData.looseUnit.trim() || 'Pcs',
    casePack: Number(formData.casePack) || 1,
    packingSize: formData.packingSize.trim() || formData.packingDetails.trim() || undefined,
    packingDetails: formData.packingDetails.trim() || formData.packingSize.trim() || undefined,
    ...(canSeeSellingRate ? { sellingRate: Number(formData.sellingRate) || 0, ratePerUnit: Number(formData.sellingRate) || 0 } : {}),
    ...(canSeePurchaseRate ? { purchaseRate: Number(formData.purchaseRate) || 0 } : {}),
    ...(formData.mrp > 0 ? { mrp: Number(formData.mrp) } : {}),
    stockCases: Number(formData.stockCases) || 0,
    minStockCases: Number(formData.minStockCases) || 10,
    godownLocation: formData.godownLocation.trim() || 'Main Godown',
    availability: formData.availability,
    isActive: formData.isActive,
    productCode: formData.productCode.trim() || undefined,
    barcode: formData.barcode.trim() || undefined,
    description: formData.description.trim() || undefined,
    imageUrl: formData.imageUrl.trim() || undefined,
    additionalImages: formData.additionalImages.filter(Boolean),
    displayOrder: Number(formData.displayOrder) || 100,
    isNewLaunch: formData.isNewLaunch,
    showOnWebsite: formData.showOnWebsite,
    showToShopkeeper: formData.showToShopkeeper,
    showToSalesman: formData.showToSalesman,
    showToPacker: formData.showToPacker,
  });

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    await addProduct(buildPayload());
    setShowAddModal(false);
    setStatusNotice({ type: 'ok', text: `"${formData.name.trim()}" नया उत्पाद सफलतापूर्वक सुरक्षित किया गया।` });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    await updateProduct(editingProduct.id, buildPayload());
    setEditingProduct(null);
    setStatusNotice({ type: 'ok', text: `"${formData.name.trim()}" अपडेट सफलतापूर्वक सेव हो गया।` });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetProduct) return;
    await deleteProduct(deleteTargetProduct.id);
    setStatusNotice({ type: 'ok', text: `"${deleteTargetProduct.name}" हटा दिया गया।` });
    setDeleteTargetProduct(null);
  };

  const handleDuplicate = async (p: Product) => {
    const res = await duplicateProduct(p.id);
    setStatusNotice(
      res.success
        ? { type: 'ok', text: `"${p.name}" की कॉपी (Duplicate) सफलतापूर्वक बन गई।` }
        : { type: 'err', text: res.error || 'Duplicate failed' }
    );
  };

  const handleToggleArchive = async (p: Product) => {
    const nextArchived = !p.isArchived;
    const res = await archiveProduct(p.id, nextArchived, !nextArchived);
    setStatusNotice(
      res.success
        ? { type: 'ok', text: nextArchived ? `"${p.name}" आर्काइव किया गया।` : `"${p.name}" पुनः सक्रिय (Restore) किया गया।` }
        : { type: 'err', text: res.error || 'Archive action failed' }
    );
  };

  const handleToggleActive = async (p: Product) => {
    const nextActive = p.isActive === false;
    const res = await archiveProduct(p.id, Boolean(p.isArchived), nextActive);
    setStatusNotice(
      res.success
        ? { type: 'ok', text: `"${p.name}" ${nextActive ? 'सक्रिय (Active)' : 'निष्क्रिय (Inactive)'} किया गया।` }
        : { type: 'err', text: res.error || 'Status toggle failed' }
    );
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products
      .filter((p) => {
        if (archiveFilter === 'ACTIVE' && p.isArchived) return false;
        if (archiveFilter === 'ARCHIVED' && !p.isArchived) return false;
        const matchQuery =
          !q ||
          p.name.toLowerCase().includes(q) ||
          (p.hindiName && p.hindiName.toLowerCase().includes(q)) ||
          (p.company && p.company.toLowerCase().includes(q)) ||
          (p.productCode && p.productCode.toLowerCase().includes(q)) ||
          (p.barcode && p.barcode.toLowerCase().includes(q));
        const matchCompany = selectedCompanyFilter === 'ALL' || p.company === selectedCompanyFilter || p.brand === selectedCompanyFilter;
        const matchCategory = selectedCategoryFilter === 'ALL' || p.category === selectedCategoryFilter;
        return matchQuery && matchCompany && matchCategory;
      })
      .sort((a, b) => (a.displayOrder ?? 100) - (b.displayOrder ?? 100));
  }, [products, searchQuery, selectedCompanyFilter, selectedCategoryFilter, archiveFilter]);

  const handleExportCsv = () => {
    const showExportPrice = Boolean(visFlags?.showExportPriceInfo ?? canSeeSellingRate);
    const headers = [
      'id',
      'productCode',
      'name',
      'hindiName',
      'company',
      'category',
      'unit',
      'casePack',
      'looseUnit',
      'packingSize',
      'stockCases',
      'availability',
      'showOnWebsite',
      ...(showExportPrice ? ['sellingRate', 'mrp'] : []),
    ];
    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredProducts.map((p) =>
      [
        p.id,
        p.productCode || '',
        p.name,
        p.hindiName || '',
        p.company || '',
        p.category,
        p.unit,
        p.casePack,
        p.looseUnit || 'Pcs',
        p.packingSize || p.packingDetails || '',
        p.stockCases ?? 0,
        p.availability || 'AVAILABLE',
        p.showOnWebsite !== false ? 'true' : 'false',
        ...(showExportPrice ? [p.sellingRate ?? p.ratePerUnit ?? 0, p.mrp ?? 0] : []),
      ]
        .map(escapeCell)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `monika-products-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportExcel = () => {
    const showExportPrice = Boolean(visFlags?.showExportPriceInfo ?? canSeeSellingRate);
    const rows = filteredProducts.map((p) => ({
      SKU: p.productCode || p.id,
      Name: p.name,
      HindiName: p.hindiName || '',
      Company: p.company || '',
      Category: p.category,
      Unit: p.unit,
      CasePack: p.casePack,
      LooseUnit: p.looseUnit || 'Pcs',
      PackingSize: p.packingSize || p.packingDetails || '',
      StockCases: p.stockCases ?? 0,
      Availability: p.availability || 'AVAILABLE',
      Active: p.isActive !== false ? 'Yes' : 'No',
      ...(showExportPrice ? { SellingRate: p.sellingRate ?? p.ratePerUnit ?? 0, MRP: p.mrp ?? 0 } : {}),
    }));
    exportRowsToExcel(`monika-products-${new Date().toISOString().slice(0, 10)}`, 'Products', rows, 'xlsx');
  };

  const toggleSelectProduct = (id: string) => {
    setSelectedProductIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBulkToggleStatus = async (isActive: boolean) => {
    if (selectedProductIds.length === 0) return;
    setBulkStatusBusy(true);
    const res = await bulkToggleProductStatus(selectedProductIds, isActive);
    setBulkStatusBusy(false);
    if (res.success) {
      setStatusNotice({
        type: 'ok',
        text: `${res.count ?? selectedProductIds.length} items ${isActive ? 'activated' : 'deactivated'}.`,
      });
      setSelectedProductIds([]);
    } else {
      setStatusNotice({ type: 'err', text: res.error || 'Bulk status update failed' });
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = editingCategory
      ? await updateProductCategory(editingCategory.id, catForm)
      : await createProductCategory(catForm);
    if (res.success) {
      setStatusNotice({ type: 'ok', text: `Category "${catForm.name}" saved.` });
      setEditingCategory(null);
      setCatForm({ code: '', name: '', hindiName: '', description: '', imageUrl: '', displayOrder: productCategories.length + 1, showOnWebsite: true, isActive: true });
    } else {
      setStatusNotice({ type: 'err', text: res.error || 'Category save failed' });
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = editingBrand ? await updateBrand(editingBrand.id, brandForm) : await createBrand(brandForm);
    if (res.success) {
      setStatusNotice({ type: 'ok', text: `Brand "${brandForm.name}" saved.` });
      setEditingBrand(null);
      setBrandForm({ name: '', companyName: '', tagline: '', logoUrl: '', displayOrder: brands.length + 1, showOnWebsite: true, isActive: true });
    } else {
      setStatusNotice({ type: 'err', text: res.error || 'Brand save failed' });
    }
  };

  const handleSaveCompanyMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = editingCompany
      ? await updateCompanyMaster(editingCompany.id, companyForm)
      : await createCompanyMaster(companyForm);
    if (res.success) {
      setStatusNotice({
        type: 'ok',
        text: editingCompany
          ? `कंपनी "${companyForm.name}" अपडेट हो गई (Linked products updated; historical invoices preserved)।`
          : `नई कंपनी "${companyForm.name}" सफलतापूर्वक जोड़ी गई।`,
      });
      setEditingCompany(null);
      setCompanyForm({ name: '', code: '', hindiName: '', description: '', status: 'ACTIVE' });
    } else {
      setStatusNotice({ type: 'err', text: res.error || 'Company save failed' });
    }
  };

  const handleInlineCreateCompany = async () => {
    const trimmed = inlineCompanyName.trim();
    if (trimmed.length < 2) {
      setInlineCompanyError('कंपनी का नाम कम से कम 2 अक्षर का होना चाहिए।');
      return;
    }
    setInlineCompanyBusy(true);
    setInlineCompanyError('');
    const res = await createCompanyMaster({
      name: trimmed,
      code: inlineCompanyCode.trim() || undefined,
      status: 'ACTIVE',
    });
    setInlineCompanyBusy(false);
    if (res.success && res.company) {
      setFormData((prev) => ({ ...prev, company: res.company!.name }));
      setInlineCompanyName('');
      setInlineCompanyCode('');
      setShowInlineNewCompany(false);
      setStatusNotice({ type: 'ok', text: `नई कंपनी "${res.company.name}" जोड़ी गई और चयनित की गई।` });
    } else {
      setInlineCompanyError(res.error || 'कंपनी जोड़ने में त्रुटि हुई।');
    }
  };

  const groupedProducts = useMemo(() => {
    const groups: Record<string, Product[]> = {};
    filteredProducts.forEach((p) => {
      const key = (p.company || p.brand || 'Unassigned').trim() || 'Unassigned';
      if (!groups[key]) groups[key] = [];
      groups[key].push(p);
    });
    return Object.entries(groups).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredProducts]);

  const renderProductFormFields = (isEdit: boolean) => (
    <div className="space-y-4">
      <div className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/30 text-[11px] text-[var(--erp-text)] font-medium">
        BUSY Enterprises 21 आधिकारिक GST बिलिंग सॉफ्टवेयर है। यहाँ उत्पाद मास्टर, पैकिंग साइज़, गोदाम स्टॉक, फोटो व पोर्टल विज़िबिलिटी नियंत्रित होती है।
      </div>

      {/* Main Photo + Crop/Camera/Gallery/Remove */}
      <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <SafeImage
              src={formData.imageUrl}
              alt={formData.name || 'Product'}
              fallbackText={formData.company || formData.name || 'MI'}
              className="w-16 h-16 rounded-xl object-cover border border-[var(--erp-border)] bg-white shrink-0"
            />
            <div>
              <div className="font-bold text-xs text-[var(--erp-text)]">मुख्य उत्पाद फोटो (Main Product Photo)</div>
              <p className="text-[11px] text-[var(--erp-muted)]">मोबाइल कैमरा / गैलरी / डेस्कटॉप से अपलोड, क्रॉप व रोटेट करें</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCropTarget({ mode: 'MAIN', initialUrl: formData.imageUrl })}
              className="px-3 py-1.5 rounded-lg bg-[#13A89E] text-white font-semibold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{formData.imageUrl ? 'Replace / Crop Photo' : 'Upload / Camera'}</span>
            </button>
            {formData.imageUrl && (
              <button
                type="button"
                onClick={() => setFormData((p) => ({ ...p, imageUrl: '' }))}
                className="px-2.5 py-1.5 rounded-lg border border-rose-300 text-rose-600 text-xs font-semibold cursor-pointer"
              >
                Remove
              </button>
            )}
          </div>
        </div>
        <input
          type="text"
          value={formData.imageUrl}
          onChange={(e) => setFormData((p) => ({ ...p, imageUrl: e.target.value }))}
          placeholder="/api/media/... or https://..."
          className="mi-input w-full text-xs"
        />

        {/* Additional Gallery Images */}
        <div className="pt-2 border-t border-[var(--erp-border)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[var(--erp-text)]">
              अतिरिक्त गैलरी फोटो ({formData.additionalImages.length})
            </span>
            <button
              type="button"
              onClick={() => setCropTarget({ mode: 'ADDITIONAL' })}
              className="px-2.5 py-1 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> Add Extra Image
            </button>
          </div>
          {formData.additionalImages.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {formData.additionalImages.map((imgUrl, idx) => (
                <div key={`${imgUrl}-${idx}`} className="relative group">
                  <SafeImage
                    src={imgUrl}
                    alt={`Extra ${idx + 1}`}
                    fallbackText={`${idx + 1}`}
                    className="w-12 h-12 rounded-lg object-cover border border-[var(--erp-border)]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        additionalImages: prev.additionalImages.filter((_, i) => i !== idx),
                      }))
                    }
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-[10px] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Basic Identity */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">उत्पाद का नाम (Product Name) *</label>
          <input
            type="text"
            required
            placeholder="उदा. Fortune Kachi Ghani Mustard Oil 15L"
            value={formData.name}
            onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
            className="mi-input w-full font-semibold"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">हिंदी नाम (Hindi Name)</label>
          <input
            type="text"
            placeholder="उदा. फॉर्च्यून कच्ची घानी 15 ली."
            value={formData.hindiName}
            onChange={(e) => setFormData((prev) => ({ ...prev, hindiName: e.target.value }))}
            className="mi-input w-full"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">कंपनी चुनें (Company Master) *</label>
          <select
            required
            value={showInlineNewCompany ? '__ADD_NEW__' : formData.company}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__ADD_NEW__') {
                setShowInlineNewCompany(true);
                setInlineCompanyError('');
              } else {
                setShowInlineNewCompany(false);
                setFormData((prev) => ({ ...prev, company: val }));
              }
            }}
            className="mi-input w-full font-semibold"
          >
            <option value="">-- कंपनी चुनें --</option>
            {activeCompanyRecords.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name} {c.code ? `(${c.code})` : ''}
              </option>
            ))}
            {formData.company &&
              !activeCompanyRecords.some((c) => c.name.toLowerCase() === formData.company.toLowerCase()) && (
                <option value={formData.company}>{formData.company}</option>
              )}
            <option value="__ADD_NEW__">+ Add New Company (नई कंपनी जोड़ें)</option>
          </select>

          {showInlineNewCompany && (
            <div className="mt-2 p-2.5 rounded-xl border border-[#13A89E]/50 bg-[#13A89E]/10 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#13A89E]">+ नई कंपनी यहीं जोड़ें</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowInlineNewCompany(false);
                    setInlineCompanyError('');
                  }}
                  className="text-[10px] text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                >
                  रद्द करें
                </button>
              </div>
              <input
                type="text"
                placeholder="Company Name (e.g. Fortune / Adani)"
                value={inlineCompanyName}
                onChange={(e) => setInlineCompanyName(e.target.value)}
                className="mi-input w-full text-xs font-semibold"
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  placeholder="Code (Optional)"
                  value={inlineCompanyCode}
                  onChange={(e) => setInlineCompanyCode(e.target.value.toUpperCase())}
                  className="mi-input w-28 text-xs font-mono"
                />
                <button
                  type="button"
                  disabled={inlineCompanyBusy}
                  onClick={handleInlineCreateCompany}
                  className="mi-btn-primary flex-1 py-1.5 text-xs"
                >
                  {inlineCompanyBusy ? 'Saving...' : 'Save & Select'}
                </button>
              </div>
              {inlineCompanyError && <p className="text-[11px] text-rose-600 font-semibold">{inlineCompanyError}</p>}
            </div>
          )}
        </div>

        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">श्रेणी (Category)</label>
          <select
            value={formData.category}
            onChange={(e) => setFormData((prev) => ({ ...prev, category: e.target.value as Product['category'] }))}
            className="mi-input w-full font-semibold"
          >
            {categoryOptions.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">डिस्प्ले क्रम (Display Order)</label>
          <input
            type="number"
            min={0}
            value={formData.displayOrder}
            onChange={(e) => setFormData((prev) => ({ ...prev, displayOrder: Number(e.target.value) || 0 }))}
            className="mi-input w-full font-mono tabular-nums"
          />
        </div>
      </div>

      {/* SKU, Barcode, Packing */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">SKU / कोड</label>
          <input
            type="text"
            value={formData.productCode}
            onChange={(e) => setFormData((prev) => ({ ...prev, productCode: e.target.value }))}
            placeholder="MI-SKU-001"
            className="mi-input w-full font-mono"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">बारकोड (Barcode)</label>
          <input
            type="text"
            value={formData.barcode}
            onChange={(e) => setFormData((prev) => ({ ...prev, barcode: e.target.value }))}
            placeholder="890..."
            className="mi-input w-full font-mono"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">कार्टन इकाई (Unit)</label>
          <input
            type="text"
            required
            value={formData.unit}
            onChange={(e) => setFormData((prev) => ({ ...prev, unit: e.target.value }))}
            placeholder="Carton / Tin"
            className="mi-input w-full"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">पेटी पैक / लूज़ यूनिट</label>
          <div className="flex gap-1.5">
            <input
              type="number"
              min={1}
              required
              value={formData.casePack}
              onChange={(e) => setFormData((prev) => ({ ...prev, casePack: Number(e.target.value) || 1 }))}
              className="mi-input w-20 font-mono font-bold tabular-nums"
            />
            <input
              type="text"
              value={formData.looseUnit}
              onChange={(e) => setFormData((prev) => ({ ...prev, looseUnit: e.target.value }))}
              placeholder="Pcs"
              className="mi-input flex-1"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">पैकिंग साइज़ (Packing Size / Details)</label>
          <input
            type="text"
            placeholder="उदा. 10 Pouches x 1L per Carton"
            value={formData.packingSize}
            onChange={(e) => setFormData((prev) => ({ ...prev, packingSize: e.target.value, packingDetails: e.target.value }))}
            className="mi-input w-full"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">उपलब्धता स्थिति (Availability)</label>
          <select
            value={formData.availability}
            onChange={(e) => setFormData((prev) => ({ ...prev, availability: e.target.value as ProductAvailability }))}
            className="mi-input w-full font-semibold"
          >
            <option value="AVAILABLE">AVAILABLE (उपलब्ध)</option>
            <option value="TEMPORARILY_UNAVAILABLE">TEMPORARILY_UNAVAILABLE (अस्थायी बंद)</option>
            <option value="DISCONTINUED">DISCONTINUED (स्थायी बंद)</option>
            <option value="HIDDEN_FROM_SHOPKEEPER">HIDDEN_FROM_SHOPKEEPER (दुकानदार छुपा)</option>
          </select>
        </div>
      </div>

      {/* Pricing (shown ONLY when authorized by Price Visibility Control) */}
      {(canSeeSellingRate || canSeePurchaseRate) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl border border-[#E5B86B]/50 bg-[#E5B86B]/10">
          {canSeeSellingRate && (
            <div>
              <label className="block font-bold text-[var(--erp-text)] mb-1">Selling Rate (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={formData.sellingRate}
                onChange={(e) => setFormData((prev) => ({ ...prev, sellingRate: Number(e.target.value) || 0 }))}
                className="mi-input w-full font-mono tabular-nums"
              />
            </div>
          )}
          {canSeePurchaseRate && (
            <div>
              <label className="block font-bold text-[var(--erp-text)] mb-1">Purchase Rate (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={formData.purchaseRate}
                onChange={(e) => setFormData((prev) => ({ ...prev, purchaseRate: Number(e.target.value) || 0 }))}
                className="mi-input w-full font-mono tabular-nums"
              />
            </div>
          )}
          <div>
            <label className="block font-bold text-[var(--erp-text)] mb-1">MRP (₹ Optional)</label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={formData.mrp}
              onChange={(e) => setFormData((prev) => ({ ...prev, mrp: Number(e.target.value) || 0 }))}
              className="mi-input w-full font-mono tabular-nums"
            />
          </div>
        </div>
      )}

      {/* Godown Stock */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">गोदाम स्टॉक (Cartons) *</label>
          <input
            type="number"
            min={0}
            required
            value={formData.stockCases}
            onChange={(e) => setFormData((prev) => ({ ...prev, stockCases: Number(e.target.value) || 0 }))}
            className="mi-input w-full font-mono font-bold text-emerald-700 dark:text-emerald-300 tabular-nums"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">न्यूनतम स्टॉक अलर्ट (Min)</label>
          <input
            type="number"
            min={0}
            value={formData.minStockCases}
            onChange={(e) => setFormData((prev) => ({ ...prev, minStockCases: Number(e.target.value) || 0 }))}
            className="mi-input w-full font-mono tabular-nums"
          />
        </div>
        <div>
          <label className="block font-bold text-[var(--erp-text)] mb-1">गोदाम स्थान (Godown)</label>
          <input
            type="text"
            value={formData.godownLocation}
            onChange={(e) => setFormData((prev) => ({ ...prev, godownLocation: e.target.value }))}
            className="mi-input w-full"
          />
        </div>
      </div>

      <div>
        <label className="block font-bold text-[var(--erp-text)] mb-1">उत्पाद विवरण (Product Description)</label>
        <textarea
          rows={2}
          value={formData.description}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="उत्पाद की विशेषताएँ, पैकिंग गुणवत्ता व उपयोग..."
          className="mi-input w-full"
        />
      </div>

      {/* Portal Visibility Matrix */}
      <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
        <div className="font-bold text-[11px] uppercase tracking-wide text-[var(--erp-muted)]">
          Visibility & Launch Controls
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
          {[
            { key: 'isActive', label: 'Active in System' },
            { key: 'showOnWebsite', label: 'Website Visible' },
            { key: 'showToShopkeeper', label: 'Shopkeeper Visible' },
            { key: 'showToSalesman', label: 'Salesman Visible' },
            { key: 'showToPacker', label: 'Packer Visible' },
            { key: 'isNewLaunch', label: 'New Launch Tag' },
          ].map((chk) => (
            <label key={chk.key} className="flex items-center gap-2 font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean((formData as Record<string, unknown>)[chk.key])}
                onChange={(e) => setFormData((prev) => ({ ...prev, [chk.key]: e.target.checked }))}
                className="rounded border-[var(--erp-border)]"
              />
              <span>{chk.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="pt-3 border-t border-[var(--erp-border)] flex justify-end gap-2">
        <button
          type="button"
          onClick={() => (isEdit ? setEditingProduct(null) : setShowAddModal(false))}
          className="mi-btn-outline px-4 py-2 text-xs"
        >
          रद्द करें
        </button>
        <button type="submit" className="mi-btn-primary px-5 py-2 text-xs inline-flex items-center gap-1.5">
          {isEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{isEdit ? 'अपडेट सुरक्षित करें' : 'उत्पाद सुरक्षित करें'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="mi-card p-4 sm:p-6 space-y-5">
      {/* Header & Sub-Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[var(--erp-border)] pb-4">
        <div>
          <h3 className="font-bold text-[var(--erp-text)] text-base flex items-center gap-2">
            <Package className="w-5 h-5 text-[#13A89E]" />
            <span>उत्पाद मास्टर, श्रेणियाँ व ब्रांड नियंत्रण (Product Master Hub)</span>
          </h3>
          <p className="text-xs text-[var(--erp-muted)] mt-0.5">
            कैमरा/गैलरी फोटो क्रॉप अपलोड, कैटेगरी/ब्रांड, पैकिंग साइज़, गोदाम स्टॉक व Bulk CSV Import/Export
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('ITEMS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'ITEMS' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <Package className="w-3.5 h-3.5" /> Products ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('COMPANIES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'COMPANIES' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <Building className="w-3.5 h-3.5" /> Companies ({companies.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('CATEGORIES')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'CATEGORIES' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <FolderTree className="w-3.5 h-3.5" /> Categories ({productCategories.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('BRANDS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'BRANDS' ? 'bg-[#142B3B] dark:bg-[#13A89E] text-white' : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Brands ({brands.length})
          </button>
        </div>
      </div>

      {statusNotice && (
        <div
          className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            statusNotice.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {statusNotice.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            {statusNotice.text}
          </span>
          <button type="button" onClick={() => setStatusNotice(null)} className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: PRODUCTS MASTER */}
      {subTab === 'ITEMS' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
                <input
                  type="text"
                  placeholder="नाम, SKU, बारकोड या ब्रांड खोजें..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="mi-input w-full pl-9"
                />
              </div>

              <select
                value={selectedCompanyFilter}
                onChange={(e) => setSelectedCompanyFilter(e.target.value)}
                className="mi-input text-xs font-medium"
              >
                <option value="ALL">All Brands / Companies</option>
                {companyList.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="mi-input text-xs font-medium"
              >
                <option value="ALL">All Categories</option>
                {categoryOptions.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={archiveFilter}
                onChange={(e) => setArchiveFilter(e.target.value as 'ACTIVE' | 'ARCHIVED' | 'ALL')}
                className="mi-input text-xs font-medium"
              >
                <option value="ACTIVE">Active Catalog</option>
                <option value="ARCHIVED">Archived Only</option>
                <option value="ALL">All Items</option>
              </select>

              <button
                type="button"
                onClick={() => setGroupByCompany((g) => !g)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
                  groupByCompany
                    ? 'bg-[#13A89E] text-white border-[#13A89E]'
                    : 'bg-[var(--erp-surface)] border-[var(--erp-border)] text-[var(--erp-text)]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Group by Company</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="mi-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                className="mi-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" /> Export .XLSX
              </button>
              {canBulkItemImport && (
                <button
                  type="button"
                  onClick={() => setShowBulkImportModal(true)}
                  className="mi-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5 border-indigo-300 text-indigo-700 dark:text-indigo-300"
                >
                  <Upload className="w-3.5 h-3.5" /> Bulk Item Import
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const init: Record<string, { imageUrl: string; isNewLaunch: boolean }> = {};
                  products.forEach((p) => {
                    init[p.id] = { imageUrl: p.imageUrl || '', isNewLaunch: Boolean(p.isNewLaunch) };
                  });
                  setBulkDrafts(init);
                  setShowBulkImageModal(true);
                }}
                className="mi-btn-outline px-3 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" /> Bulk Photos
              </button>
              <button
                type="button"
                onClick={openAddModal}
                className="mi-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" /> + Add New Item
              </button>
            </div>
          </div>

          {selectedProductIds.length > 0 && (
            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[var(--erp-text)]">
                {selectedProductIds.length} products selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bulkStatusBusy}
                  onClick={() => handleBulkToggleStatus(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  Bulk Activate
                </button>
                <button
                  type="button"
                  disabled={bulkStatusBusy}
                  onClick={() => handleBulkToggleStatus(false)}
                  className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
                >
                  Bulk Deactivate
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedProductIds([])}
                  className="px-2.5 py-1.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {/* Mobile Cards */}
          <div className="md:hidden space-y-2.5">
            {filteredProducts.map((p) => {
              const stock = p.stockCases ?? 0;
              const minStock = p.minStockCases ?? 10;
              const avail = p.availability || 'AVAILABLE';
              return (
                <div key={p.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-3.5 space-y-2.5 text-xs">
                  <div className="flex items-start gap-3">
                    <SafeImage
                      src={p.imageUrl}
                      alt={p.name}
                      fallbackText={p.company || p.name}
                      className="w-14 h-14 rounded-xl object-cover border border-[var(--erp-border)] bg-white shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-[var(--erp-text)] truncate">{p.name}</div>
                      <div className="text-[11px] text-[var(--erp-muted)] truncate">{p.hindiName}</div>
                      <div className="text-[11px] text-[#13A89E] font-semibold mt-0.5">
                        {p.company} · {p.category}
                        {p.isArchived ? ' · ARCHIVED' : p.isActive === false ? ' · INACTIVE' : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                    <div>
                      <span className="font-semibold text-[var(--erp-text)]">
                        {p.unit} · {p.casePack} {p.looseUnit || 'Pcs'}
                      </span>
                      {(p.packingSize || p.packingDetails) && (
                        <span className="block text-[10px] text-[var(--erp-muted)]">{p.packingSize || p.packingDetails}</span>
                      )}
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className={`font-bold ${stock <= minStock ? 'text-rose-600' : 'text-emerald-600'}`}>{stock} cs</span>
                      {canSeeSellingRate && (p.sellingRate ?? p.ratePerUnit) !== undefined && (
                        <div className="text-[11px] font-bold">₹{p.sellingRate ?? p.ratePerUnit}</div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <select
                      value={avail}
                      onChange={(e) => updateProductAvailability(p.id, e.target.value as ProductAvailability)}
                      className="mi-input flex-1 min-h-[40px] text-xs font-semibold"
                    >
                      <option value="AVAILABLE">Available</option>
                      <option value="TEMPORARILY_UNAVAILABLE">Temp Closed</option>
                      <option value="DISCONTINUED">Discontinued</option>
                      <option value="HIDDEN_FROM_SHOPKEEPER">Hidden Shopkeeper</option>
                    </select>
                    <button type="button" onClick={() => openEditModal(p)} className="min-h-[40px] px-3 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold cursor-pointer">
                      Edit
                    </button>
                    <button type="button" onClick={() => handleDuplicate(p)} className="min-h-[40px] px-2.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] cursor-pointer" title="Duplicate">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={() => handleToggleArchive(p)} className="min-h-[40px] px-2.5 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] cursor-pointer" title="Archive / Restore">
                      {p.isArchived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table OR Grouped by Company */}
          {groupByCompany ? (
            <div className="space-y-4">
              {groupedProducts.map(([compName, compProducts]) => (
                <div key={compName} className="rounded-xl border border-[var(--erp-border)] overflow-hidden bg-[var(--erp-surface)]">
                  <div className="px-4 py-2.5 bg-[#142B3B]/95 text-white flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-bold">
                      <Building className="w-4 h-4 text-[#13A89E]" />
                      <span>{compName}</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 font-mono text-[11px]">
                      {compProducts.length} Items
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--erp-border)]">
                    {compProducts.map((p) => (
                      <div key={p.id} className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[var(--erp-surface-2)]/50">
                        <div className="flex items-center gap-3 min-w-[200px] flex-1">
                          <SafeImage
                            src={p.imageUrl}
                            alt={p.name}
                            fallbackText={p.company || p.name}
                            className="w-10 h-10 rounded-lg object-cover border border-[var(--erp-border)] bg-white shrink-0"
                          />
                          <div>
                            <div className="font-bold text-[var(--erp-text)]">{p.name}</div>
                            <div className="text-[11px] text-[var(--erp-muted)]">
                              {p.category} · {p.unit} · {p.casePack} {p.looseUnit || 'Pcs'}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 font-mono tabular-nums">
                          <span className={`font-bold ${(p.stockCases ?? 0) <= (p.minStockCases ?? 10) ? 'text-rose-600' : 'text-emerald-600'}`}>
                            {p.stockCases ?? 0} cs
                          </span>
                          {canSeeSellingRate && (p.sellingRate ?? p.ratePerUnit) !== undefined && (
                            <span className="font-bold">₹{(p.sellingRate ?? p.ratePerUnit ?? 0).toLocaleString('en-IN')}</span>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 cursor-pointer"
                            title="Edit Product"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="hidden md:block erp-table-wrap border border-[var(--erp-border)] rounded-xl">
              <table className="w-full mi-table text-xs">
                <thead>
                  <tr>
                    <th className="w-8 text-center">
                      <input
                        type="checkbox"
                        checked={filteredProducts.length > 0 && filteredProducts.every((p) => selectedProductIds.includes(p.id))}
                        onChange={(e) =>
                          setSelectedProductIds(e.target.checked ? filteredProducts.map((p) => p.id) : [])
                        }
                      />
                    </th>
                    <th>उत्पाद व फोटो</th>
                    <th>ब्रांड / श्रेणी</th>
                    <th>SKU / बारकोड</th>
                    <th>पैकिंग / यूनिट</th>
                    {canSeeSellingRate && <th className="text-right">Selling Rate</th>}
                    {canSeePurchaseRate && <th className="text-right">Avg Cost / Val</th>}
                    <th className="text-right">स्टॉक</th>
                    <th className="text-center">पोर्टल</th>
                    <th className="text-center">उपलब्धता</th>
                    <th className="text-center">कार्रवाई</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => {
                    const stock = p.stockCases ?? 0;
                    const minStock = p.minStockCases ?? 10;
                    const avail = p.availability || 'AVAILABLE';
                    const checked = selectedProductIds.includes(p.id);
                    return (
                      <tr key={p.id} className={p.isArchived ? 'opacity-60' : ''}>
                        <td className="text-center">
                          <input type="checkbox" checked={checked} onChange={() => toggleSelectProduct(p.id)} />
                        </td>
                        <td>
                          <div className="flex items-center gap-3">
                            <SafeImage
                              src={p.imageUrl}
                              alt={p.name}
                              fallbackText={p.company || p.name}
                              className="w-10 h-10 rounded-lg object-cover border border-[var(--erp-border)] bg-white shrink-0"
                            />
                            <div>
                              <div className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                                <span>{p.name}</span>
                                {p.isNewLaunch && <span className="text-[10px] text-[#E5B86B] font-bold">NEW</span>}
                              </div>
                              <div className="text-[11px] text-[var(--erp-muted)]">{p.hindiName}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="font-semibold text-[var(--erp-text)]">{p.company}</div>
                          <div className="text-[10px] text-[var(--erp-muted)]">{p.category} · Order #{p.displayOrder ?? 100}</div>
                        </td>
                        <td className="font-mono text-[11px]">
                          <div>{p.productCode || '—'}</div>
                          {p.barcode && <div className="text-[10px] text-[var(--erp-muted)]">{p.barcode}</div>}
                        </td>
                        <td>
                          <div className="font-semibold">{p.unit} · {p.casePack} {p.looseUnit || 'Pcs'}</div>
                          {(p.packingSize || p.packingDetails) && (
                            <div className="text-[10px] text-[var(--erp-muted)]">{p.packingSize || p.packingDetails}</div>
                          )}
                        </td>
                        {canSeeSellingRate && (
                          <td className="text-right font-mono font-bold tabular-nums">
                            ₹{(p.sellingRate ?? p.ratePerUnit ?? 0).toLocaleString('en-IN')}
                          </td>
                        )}
                        {canSeePurchaseRate && (
                          <td className="text-right font-mono tabular-nums">
                            <div className="font-semibold text-slate-900">
                              Avg ₹{(p.weightedAvgPurchaseRate ?? p.purchaseRate ?? 0).toLocaleString('en-IN')}
                            </div>
                            <div className="text-[10px] text-[var(--erp-muted)]">
                              Val ₹{(p.stockValuation ?? 0).toLocaleString('en-IN')}
                            </div>
                          </td>
                        )}
                        <td className="text-right font-mono font-bold tabular-nums">
                          <span className={stock <= minStock ? 'text-rose-600' : 'text-emerald-600'}>{stock} cs</span>
                          {p.currentAvailableUnits !== undefined && (
                            <div className="text-[10px] text-[var(--erp-muted)] font-normal">
                              {p.currentAvailableUnits} {p.looseUnit || 'Pcs'}
                            </div>
                          )}
                          <div className="text-[10px] text-[var(--erp-muted)] font-normal">{p.godownLocation || 'Main Godown'}</div>
                        </td>
                        <td className="text-center text-[10px] font-semibold">
                          <div className="flex flex-col items-center gap-0.5">
                            <span className={p.showOnWebsite !== false ? 'text-emerald-600' : 'text-[var(--erp-muted)]'}>
                              Web: {p.showOnWebsite !== false ? 'ON' : 'OFF'}
                            </span>
                            <span className={p.isActive !== false ? 'text-[#13A89E]' : 'text-rose-500'}>
                              {p.isArchived ? 'Archived' : p.isActive !== false ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                        </td>
                        <td className="text-center">
                          <select
                            value={avail}
                            onChange={(e) => updateProductAvailability(p.id, e.target.value as ProductAvailability)}
                            className="mi-input py-1 px-2 text-[11px] font-semibold"
                          >
                            <option value="AVAILABLE">Available</option>
                            <option value="TEMPORARILY_UNAVAILABLE">Temp Closed</option>
                            <option value="DISCONTINUED">Discontinued</option>
                            <option value="HIDDEN_FROM_SHOPKEEPER">Hidden Shop</option>
                          </select>
                        </td>
                        <td className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="p-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 cursor-pointer"
                              title="Edit Product"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(p)}
                              className="p-1.5 rounded-lg bg-[var(--erp-surface-2)] hover:bg-[#13A89E]/15 text-[var(--erp-text)] cursor-pointer"
                              title="Duplicate Product"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(p)}
                              className="p-1.5 rounded-lg bg-[var(--erp-surface-2)] hover:bg-[#13A89E]/15 text-[var(--erp-text)] cursor-pointer"
                              title={p.isActive !== false ? 'Deactivate' : 'Activate'}
                            >
                              {p.isActive !== false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-rose-500" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleArchive(p)}
                              className="p-1.5 rounded-lg bg-[var(--erp-surface-2)] hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                              title={p.isArchived ? 'Restore' : 'Archive'}
                            >
                              {p.isArchived ? <RotateCcw className="w-3.5 h-3.5 text-emerald-600" /> : <Archive className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTargetProduct(p)}
                              className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB: COMPANY MASTER CRUD */}
      {subTab === 'COMPANIES' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={handleSaveCompanyMaster} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-4 space-y-3 text-xs h-fit">
            <h4 className="font-bold text-sm flex items-center gap-2">
              <Building className="w-4 h-4 text-[#13A89E]" />
              <span>{editingCompany ? 'कंपनी नाम / विवरण अपडेट करें' : 'नई कंपनी जोड़ें (Company Master)'}</span>
            </h4>
            <p className="text-[11px] text-[var(--erp-muted)]">
              कंपनी का नाम बदलने पर संबंधित प्रोडक्ट्स अपने-आप अपडेट होते हैं, जबकि पुराने ऑर्डर व बिल सुरक्षित रहते हैं।
            </p>
            <div>
              <label className="block font-semibold mb-1">Company Name *</label>
              <input
                type="text"
                required
                value={companyForm.name}
                onChange={(e) => setCompanyForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Adani Wilmar / Monika Industries"
                className="mi-input w-full font-semibold"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Company Code</label>
                <input
                  type="text"
                  value={companyForm.code}
                  onChange={(e) => setCompanyForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                  placeholder="AUTO"
                  className="mi-input w-full font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Status</label>
                <select
                  value={companyForm.status}
                  onChange={(e) => setCompanyForm((p) => ({ ...p, status: e.target.value as 'ACTIVE' | 'INACTIVE' }))}
                  className="mi-input w-full font-semibold"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="INACTIVE">INACTIVE</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Hindi Name (Optional)</label>
              <input
                type="text"
                value={companyForm.hindiName}
                onChange={(e) => setCompanyForm((p) => ({ ...p, hindiName: e.target.value }))}
                placeholder="मोनिका इंडस्ट्रीज"
                className="mi-input w-full"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Description / Notes</label>
              <textarea
                rows={2}
                value={companyForm.description}
                onChange={(e) => setCompanyForm((p) => ({ ...p, description: e.target.value }))}
                className="mi-input w-full"
              />
            </div>
            <div className="flex gap-2 pt-2">
              {editingCompany && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCompany(null);
                    setCompanyForm({ name: '', code: '', hindiName: '', description: '', status: 'ACTIVE' });
                  }}
                  className="mi-btn-outline px-3 py-2 text-xs"
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="mi-btn-primary flex-1 py-2 text-xs">
                {editingCompany ? 'Update / Rename Company' : '+ Create Company'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-2 space-y-3">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-[var(--erp-muted)]" />
              <input
                type="text"
                placeholder="कंपनी नाम या कोड खोजें..."
                value={companySearch}
                onChange={(e) => setCompanySearch(e.target.value)}
                className="mi-input w-full pl-9 text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {companies
                .filter((c) => {
                  const q = companySearch.trim().toLowerCase();
                  return !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q);
                })
                .map((c) => {
                  const linkedCount = products.filter(
                    (p) => !p.isArchived && (p.company || p.brand || '').trim().toLowerCase() === c.name.trim().toLowerCase()
                  ).length;
                  return (
                    <div key={c.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-4 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[var(--erp-text)] truncate">{c.name}</div>
                          <div className="text-[11px] font-mono text-[var(--erp-muted)]">
                            {c.code} · {linkedCount} Linked Products
                          </div>
                          {c.hindiName && <div className="text-[11px] text-[#13A89E] font-medium">{c.hindiName}</div>}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            c.status === 'ACTIVE'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                      {c.description && <p className="text-[11px] text-[var(--erp-muted)] line-clamp-2">{c.description}</p>}
                      <div className="flex items-center justify-between pt-2 border-t border-[var(--erp-border)] gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCompany(c);
                            setCompanyForm({
                              name: c.name,
                              code: c.code,
                              hindiName: c.hindiName || '',
                              description: c.description || '',
                              status: c.status,
                            });
                          }}
                          className="mi-btn-outline px-2.5 py-1 text-[11px] inline-flex items-center gap-1"
                        >
                          <Edit className="w-3 h-3" /> Rename / Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const next = c.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
                            const r = await toggleCompanyStatus(c.id, next);
                            setStatusNotice(
                              r.success
                                ? { type: 'ok', text: `${c.name} को ${next} किया गया।` }
                                : { type: 'err', text: r.error || 'Status update failed' }
                            );
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            c.status === 'ACTIVE'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {c.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CATEGORIES CRUD */}
      {subTab === 'CATEGORIES' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={handleSaveCategory} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-4 space-y-3 text-xs">
            <h4 className="font-bold text-sm">{editingCategory ? 'Edit Category' : 'Add Product Category'}</h4>
            <div>
              <label className="block font-semibold mb-1">Category Code *</label>
              <input
                type="text"
                required
                disabled={Boolean(editingCategory)}
                value={catForm.code}
                onChange={(e) => setCatForm((p) => ({ ...p, code: e.target.value.toUpperCase().replace(/\s+/g, '_') }))}
                placeholder="BEVERAGES_PREMIUM"
                className="mi-input w-full font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Category Name *</label>
              <input
                type="text"
                required
                value={catForm.name}
                onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Edible Oils"
                className="mi-input w-full"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Hindi Name</label>
              <input
                type="text"
                value={catForm.hindiName}
                onChange={(e) => setCatForm((p) => ({ ...p, hindiName: e.target.value }))}
                placeholder="खाद्य तेल"
                className="mi-input w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">Display Order</label>
                <input
                  type="number"
                  value={catForm.displayOrder}
                  onChange={(e) => setCatForm((p) => ({ ...p, displayOrder: Number(e.target.value) || 1 }))}
                  className="mi-input w-full font-mono"
                />
              </div>
              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={catForm.showOnWebsite}
                    onChange={(e) => setCatForm((p) => ({ ...p, showOnWebsite: e.target.checked }))}
                  />
                  <span>Show on Website</span>
                </label>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCropTarget({ mode: 'CATEGORY', initialUrl: catForm.imageUrl })}
                className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
              >
                <Camera className="w-3.5 h-3.5" /> Upload Cover
              </button>
              {catForm.imageUrl && <span className="text-[10px] text-emerald-600 font-semibold">Image attached</span>}
            </div>
            <div className="flex gap-2 pt-2">
              {editingCategory && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCategory(null);
                    setCatForm({ code: '', name: '', hindiName: '', description: '', imageUrl: '', displayOrder: 1, showOnWebsite: true, isActive: true });
                  }}
                  className="mi-btn-outline px-3 py-2 text-xs"
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="mi-btn-primary flex-1 py-2 text-xs">
                {editingCategory ? 'Update Category' : 'Create Category'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-2 erp-table-wrap border border-[var(--erp-border)] rounded-xl">
            <table className="w-full mi-table text-xs">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Category Name</th>
                  <th className="text-center">Order</th>
                  <th className="text-center">Website</th>
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {productCategories.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono font-bold">{c.code}</td>
                    <td>
                      <div className="font-bold">{c.name}</div>
                      {c.hindiName && <div className="text-[11px] text-[var(--erp-muted)]">{c.hindiName}</div>}
                    </td>
                    <td className="text-center font-mono">{c.displayOrder}</td>
                    <td className="text-center">{c.showOnWebsite !== false ? 'Visible' : 'Hidden'}</td>
                    <td className="text-center">
                      <div className="flex justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategory(c);
                            setCatForm({
                              code: c.code,
                              name: c.name,
                              hindiName: c.hindiName || '',
                              description: c.description || '',
                              imageUrl: c.imageUrl || '',
                              displayOrder: c.displayOrder,
                              showOnWebsite: c.showOnWebsite !== false,
                              isActive: c.isActive,
                            });
                          }}
                          className="p-1.5 rounded-lg bg-amber-500/15 text-amber-700 cursor-pointer"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteProductCategory(c.id)}
                          className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: BRANDS CRUD */}
      {subTab === 'BRANDS' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form onSubmit={handleSaveBrand} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] p-4 space-y-3 text-xs">
            <h4 className="font-bold text-sm">{editingBrand ? 'Edit Brand / Company' : 'Add Brand / Company'}</h4>
            <div>
              <label className="block font-semibold mb-1">Brand Name *</label>
              <input
                type="text"
                required
                value={brandForm.name}
                onChange={(e) => setBrandForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="Fortune"
                className="mi-input w-full"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Company Legal Name</label>
              <input
                type="text"
                value={brandForm.companyName}
                onChange={(e) => setBrandForm((p) => ({ ...p, companyName: e.target.value }))}
                placeholder="Adani Wilmar Ltd."
                className="mi-input w-full"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Tagline</label>
              <input
                type="text"
                value={brandForm.tagline}
                onChange={(e) => setBrandForm((p) => ({ ...p, tagline: e.target.value }))}
                className="mi-input w-full"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCropTarget({ mode: 'BRAND', initialUrl: brandForm.logoUrl })}
                className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1"
              >
                <Camera className="w-3.5 h-3.5" /> Upload Brand Logo
              </button>
              {brandForm.logoUrl && <span className="text-[10px] text-emerald-600 font-semibold">Logo ready</span>}
            </div>
            <label className="flex items-center gap-2 font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={brandForm.showOnWebsite}
                onChange={(e) => setBrandForm((p) => ({ ...p, showOnWebsite: e.target.checked }))}
              />
              <span>Show on Homepage Brands Strip</span>
            </label>
            <div className="flex gap-2 pt-2">
              {editingBrand && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingBrand(null);
                    setBrandForm({ name: '', companyName: '', tagline: '', logoUrl: '', displayOrder: 1, showOnWebsite: true, isActive: true });
                  }}
                  className="mi-btn-outline px-3 py-2 text-xs"
                >
                  Cancel
                </button>
              )}
              <button type="submit" className="mi-btn-primary flex-1 py-2 text-xs">
                {editingBrand ? 'Update Brand' : 'Create Brand'}
              </button>
            </div>
          </form>

          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            {brands.map((b) => (
              <div key={b.id} className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-3.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3 min-w-0">
                  <SafeImage src={b.logoUrl} alt={b.name} fallbackText={b.name} className="w-11 h-11 rounded-lg object-cover border border-[var(--erp-border)] shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--erp-text)] truncate">{b.name}</div>
                    <div className="text-[11px] text-[var(--erp-muted)] truncate">{b.companyName || b.tagline || 'Active Partner Brand'}</div>
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBrand(b);
                      setBrandForm({
                        name: b.name,
                        companyName: b.companyName || '',
                        tagline: b.tagline || '',
                        logoUrl: b.logoUrl || '',
                        displayOrder: b.displayOrder,
                        showOnWebsite: b.showOnWebsite !== false,
                        isActive: b.isActive,
                      });
                    }}
                    className="p-1.5 rounded-lg bg-amber-500/15 text-amber-700 cursor-pointer"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBrand(b.id)}
                    className="p-1.5 rounded-lg bg-rose-500/15 text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] px-6 py-4 bg-[#142B3B] text-white">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-[#13A89E]" />
                <h3 className="font-bold text-sm text-white">नया उत्पाद जोड़ें (Add Product Master Item)</h3>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveNew} className="p-6 text-xs">
              {renderProductFormFields(false)}
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-2xl bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] px-6 py-4 bg-[#142B3B] text-white">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-[#E5B86B]" />
                <h3 className="font-bold text-sm text-white">उत्पाद संपादित करें (Edit Product)</h3>
              </div>
              <button type="button" onClick={() => setEditingProduct(null)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 text-xs">
              {renderProductFormFields(true)}
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTargetProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-base">उत्पाद हटाने की पुष्टि</h3>
            </div>
            <p className="text-xs text-[var(--erp-muted)]">
              क्या आप सचमुच <strong>"{deleteTargetProduct.name}"</strong> को हटाना चाहते हैं? (सुरक्षित विकल्प के लिए Archive का उपयोग करें)
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleteTargetProduct(null)} className="mi-btn-outline px-4 py-2 text-xs">
                रद्द करें
              </button>
              <button type="button" onClick={handleConfirmDelete} className="mi-btn-danger px-4 py-2 text-xs">
                हाँ, हटाएं
              </button>
            </div>
          </div>
        </div>
      )}

      <BulkImportModal
        isOpen={showBulkImportModal}
        onClose={() => setShowBulkImportModal(false)}
        entityType="PRODUCTS"
        title="Bulk Item / Product Import"
      />

      {/* Bulk Photo Manager Modal */}
      {showBulkImageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0C1B26]/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-4xl bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[var(--erp-border)] px-6 py-4 bg-[#142B3B] text-white">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#13A89E]" />
                <h3 className="font-bold text-sm text-white">Bulk Product Photo & New Launch Manager</h3>
              </div>
              <button type="button" onClick={() => setShowBulkImageModal(false)} className="text-slate-300 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-2.5 text-xs flex-1">
              {products.map((p) => {
                const draft = bulkDrafts[p.id] || { imageUrl: p.imageUrl || '', isNewLaunch: Boolean(p.isNewLaunch) };
                return (
                  <div key={p.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-col sm:flex-row sm:items-center gap-3">
                    <SafeImage
                      src={draft.imageUrl}
                      alt={p.name}
                      fallbackText={p.company || p.name}
                      className="w-12 h-12 rounded-lg object-cover border border-[var(--erp-border)] bg-white shrink-0"
                    />
                    <div className="min-w-[180px] flex-1">
                      <div className="font-bold">{p.name}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{p.company} · {p.productCode || p.id}</div>
                    </div>
                    <input
                      type="text"
                      value={draft.imageUrl}
                      onChange={(e) => setBulkDrafts((prev) => ({ ...prev, [p.id]: { ...draft, imageUrl: e.target.value } }))}
                      placeholder="/api/media/... or https://..."
                      className="mi-input flex-[2]"
                    />
                    <button
                      type="button"
                      onClick={() => setCropTarget({ mode: 'BULK_ROW', rowId: p.id, initialUrl: draft.imageUrl })}
                      className="mi-btn-outline px-3 py-1.5 text-xs inline-flex items-center gap-1 shrink-0"
                    >
                      <Camera className="w-3.5 h-3.5" /> Crop Upload
                    </button>
                    <label className="flex items-center gap-1.5 font-semibold text-[#E5B86B] cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={draft.isNewLaunch}
                        onChange={(e) => setBulkDrafts((prev) => ({ ...prev, [p.id]: { ...draft, isNewLaunch: e.target.checked } }))}
                      />
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>New Launch</span>
                    </label>
                  </div>
                );
              })}
            </div>
            <div className="px-6 py-4 border-t border-[var(--erp-border)] flex justify-end gap-2 bg-[var(--erp-surface-2)]">
              <button type="button" onClick={() => setShowBulkImageModal(false)} className="mi-btn-outline px-4 py-2 text-xs">
                Close
              </button>
              <button
                type="button"
                disabled={bulkSaving}
                onClick={async () => {
                  setBulkSaving(true);
                  const updates = products
                    .filter((p) => {
                      const d = bulkDrafts[p.id];
                      return d && (d.imageUrl !== (p.imageUrl || '') || d.isNewLaunch !== Boolean(p.isNewLaunch));
                    })
                    .map((p) => ({
                      productId: p.id,
                      imageUrl: bulkDrafts[p.id].imageUrl,
                      isNewLaunch: bulkDrafts[p.id].isNewLaunch,
                    }));
                  const res = await bulkUpdateProductImages(updates);
                  setBulkSaving(false);
                  if (res.success) {
                    setStatusNotice({ type: 'ok', text: `Saved ${res.updatedCount ?? updates.length} product image updates!` });
                    setShowBulkImageModal(false);
                  } else {
                    setStatusNotice({ type: 'err', text: res.error || 'Failed to save bulk images' });
                  }
                }}
                className="mi-btn-primary px-5 py-2 text-xs"
              >
                {bulkSaving ? 'Saving...' : 'Save All Photos'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Universal Crop/Camera/Gallery Upload Modal */}
      {cropTarget && (
        <ImageUploadCropModal
          isOpen={true}
          onClose={() => setCropTarget(null)}
          category={
            cropTarget.mode === 'ADDITIONAL'
              ? 'PRODUCT_GALLERY'
              : cropTarget.mode === 'CATEGORY' || cropTarget.mode === 'BRAND'
              ? 'GENERAL'
              : 'PRODUCT'
          }
          title={
            cropTarget.mode === 'ADDITIONAL'
              ? 'Upload Additional Gallery Image'
              : cropTarget.mode === 'CATEGORY'
              ? 'Upload Category Cover Image'
              : cropTarget.mode === 'BRAND'
              ? 'Upload Brand Logo'
              : 'Upload & Crop Product Photo'
          }
          initialImageUrl={cropTarget.initialUrl}
          onUploaded={(url) => {
            if (cropTarget.mode === 'MAIN') {
              setFormData((p) => ({ ...p, imageUrl: url }));
            } else if (cropTarget.mode === 'ADDITIONAL') {
              setFormData((p) => ({ ...p, additionalImages: [...p.additionalImages, url] }));
            } else if (cropTarget.mode === 'BULK_ROW' && cropTarget.rowId) {
              setBulkDrafts((prev) => ({
                ...prev,
                [cropTarget.rowId!]: {
                  imageUrl: url,
                  isNewLaunch: Boolean(prev[cropTarget.rowId!]?.isNewLaunch),
                },
              }));
            } else if (cropTarget.mode === 'CATEGORY') {
              setCatForm((p) => ({ ...p, imageUrl: url }));
            } else if (cropTarget.mode === 'BRAND') {
              setBrandForm((p) => ({ ...p, logoUrl: url }));
            }
          }}
        />
      )}
    </div>
  );
};
