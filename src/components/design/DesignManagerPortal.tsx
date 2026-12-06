import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Globe,
  Store,
  Sparkles,
  Megaphone,
  BarChart3,
  Save,
  Send,
  CheckCircle2,
  XCircle,
  Eye,
  Plus,
  Trash2,
  Monitor,
  Smartphone,
  Upload,
  Lock,
  ShieldCheck,
  Edit3,
  Clock,
  Image as ImageIcon,
  Camera,
  ArrowUp,
  ArrowDown,
  EyeOff,
  LayoutGrid,
  FileText,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AnnouncementAudience,
  CmsContentSnapshot,
  CmsTemplateId,
  ContactSettings,
  DesignManagerPermissionProfile,
  SchemeTemplateKey,
  SchemeTemplateRecord,
  TargetedAnnouncement,
  WebsiteBannerItem,
  isAdminRole,
} from '../../types';
import { ROLE_MENU_REGISTRY } from '../../utils/menuRegistry';
import { RoleSidebarLayout, SidebarMenuNode } from '../layout/RoleSidebarLayout';
import { SparkKpiCard } from '../common/ErpCharts';
import { ImageUploadCropModal } from '../common/ImageUploadCropModal';
import { ProductDisplayPatternEditor } from '../common/ProductDisplayPatternEditor';
import { AdminCataloguePdfTab } from '../admin/AdminCataloguePdfTab';
import { TeamChatModule } from '../chat/TeamChatModule';

const ALL_TRUE_PERMS: DesignManagerPermissionProfile = {
  editWebsiteLayout: true,
  manageBanners: true,
  createSchemeTemplates: true,
  editSchemeTemplates: true,
  submitSchemesForApproval: true,
  uploadWebsiteMedia: true,
  editShopkeeperProfileInfo: true,
  createPromoContent: true,
  viewContentAnalytics: true,
  manageCategoriesShowcase: true,
  publishContent: true,
  editContactFooterInfo: true,
};

const TEMPLATE_OPTIONS: Array<{
  key: SchemeTemplateKey;
  label: string;
  hindi: string;
  defaultBg: string;
  defaultAccent: string;
  defaultText: string;
}> = [
  { key: 'FESTIVAL_OFFER', label: 'Festival Offer', hindi: 'त्योहार विशेष ऑफर', defaultBg: '#7c2d12', defaultAccent: '#f59e0b', defaultText: '#ffffff' },
  { key: 'LIMITED_TIME_OFFER', label: 'Limited Time Offer', hindi: 'सीमित समय ऑफर', defaultBg: '#881337', defaultAccent: '#fbbf24', defaultText: '#ffffff' },
  { key: 'PRODUCT_DISCOUNT', label: 'Product Discount', hindi: 'उत्पाद छूट ऑफर', defaultBg: '#0f172a', defaultAccent: '#38bdf8', defaultText: '#ffffff' },
  { key: 'COMPANY_SCHEME', label: 'Company Trade Scheme', hindi: 'कंपनी ट्रेड स्कीम', defaultBg: '#064e3b', defaultAccent: '#34d399', defaultText: '#ffffff' },
  { key: 'BUY_MORE_SAVE_MORE', label: 'Buy More Save More', hindi: 'अधिक खरीदें अधिक बचाएं', defaultBg: '#1e1b4b', defaultAccent: '#a78bfa', defaultText: '#ffffff' },
  { key: 'COMBO_OFFER', label: 'Combo Pack Offer', hindi: 'कॉम्बो पैक ऑफर', defaultBg: '#312e81', defaultAccent: '#f472b6', defaultText: '#ffffff' },
  { key: 'NEW_PRODUCT_LAUNCH', label: 'New Product Launch', hindi: 'नया उत्पाद लॉन्च', defaultBg: '#134e4a', defaultAccent: '#2dd4bf', defaultText: '#ffffff' },
  { key: 'STOCK_ALERT', label: 'Stock Arrival Alert', hindi: 'नया स्टॉक अलर्ट', defaultBg: '#1e293b', defaultAccent: '#22c55e', defaultText: '#ffffff' },
  { key: 'PRICE_INCREASE_ALERT', label: 'Rate Revision Notice', hindi: 'दर सूचना नोटिस', defaultBg: '#451a03', defaultAccent: '#f97316', defaultText: '#ffffff' },
  { key: 'SPECIAL_RETAILER_OFFER', label: 'Special Retailer Offer', hindi: 'विशेष रिटेलर स्कीम', defaultBg: '#172554', defaultAccent: '#60a5fa', defaultText: '#ffffff' },
];

const PERMISSION_LABELS: Array<{ key: keyof Omit<DesignManagerPermissionProfile, 'updatedAt' | 'updatedBy'>; label: string }> = [
  { key: 'editWebsiteLayout', label: 'Edit Website Layout & Hero' },
  { key: 'manageBanners', label: 'Manage Website Banners' },
  { key: 'createSchemeTemplates', label: 'Create Scheme Templates' },
  { key: 'editSchemeTemplates', label: 'Edit Scheme Templates' },
  { key: 'submitSchemesForApproval', label: 'Submit Schemes for Approval' },
  { key: 'uploadWebsiteMedia', label: 'Upload Logos & Media' },
  { key: 'editShopkeeperProfileInfo', label: 'Propose Shopkeeper Profile Updates' },
  { key: 'createPromoContent', label: 'Create Promotional Notices' },
  { key: 'viewContentAnalytics', label: 'View Engagement Analytics' },
  { key: 'manageCategoriesShowcase', label: 'Manage Categories & Brands Showcase' },
  { key: 'publishContent', label: 'Direct Publish Live (Bypass Queue)' },
  { key: 'editContactFooterInfo', label: 'Edit Contact & Footer Info' },
];

const readImageAsDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.readAsDataURL(file);
  });

export const DesignManagerPortal: React.FC = () => {
  const {
    currentUser,
    retailers,
    products,
    companySettings,
    cmsState,
    websiteBanners,
    schemeTemplates,
    profileUpdateRequests,
    targetedAnnouncements,
    companyDisplaySettings,
    chatUnreadCount,
    saveWebsiteStudio,
    createSchemeTemplate,
    updateSchemeTemplate,
    submitSchemeTemplate,
    reviewSchemeTemplate,
    submitProfileUpdateRequest,
    savePromoContent,
  } = useApp();

  const isAdmin = isAdminRole(currentUser.role);
  const dp: DesignManagerPermissionProfile = useMemo(() => {
    if (isAdmin) return ALL_TRUE_PERMS;
    return currentUser.designPermissions || {
      editWebsiteLayout: true,
      manageBanners: true,
      createSchemeTemplates: true,
      editSchemeTemplates: true,
      submitSchemesForApproval: true,
      uploadWebsiteMedia: true,
      editShopkeeperProfileInfo: true,
      createPromoContent: true,
      viewContentAnalytics: true,
      manageCategoriesShowcase: true,
      publishContent: false,
      editContactFooterInfo: true,
    };
  }, [isAdmin, currentUser.designPermissions]);

  const [activeMenuKey, setActiveMenuKey] = useState<string>('DM_DASHBOARD');
  const [activeSubmenuKey, setActiveSubmenuKey] = useState<string>('DM_DASH_METRICS');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4500);
  };

  // ==================== WEBSITE DESIGN STUDIO STATE ====================
  const [studioDraft, setStudioDraft] = useState<Partial<CmsContentSnapshot>>(() => ({
    ...(cmsState?.draft || cmsState?.published || {}),
  }));
  const [bannersDraft, setBannersDraft] = useState<WebsiteBannerItem[]>(() => [...(websiteBanners || [])]);
  const [previewViewport, setPreviewViewport] = useState<'DESKTOP' | 'MOBILE'>('DESKTOP');
  const [studioCropTarget, setStudioCropTarget] = useState<'logoUrl' | 'heroBannerUrl' | 'newBanner' | null>(null);
  const [newBanner, setNewBanner] = useState({
    titleEn: '',
    titleHi: '',
    subtitleEn: '',
    imageUrl: '',
    ctaLabel: 'Explore Offer',
    placement: 'HERO_TOP' as WebsiteBannerItem['placement'],
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2026-12-31',
  });

  useEffect(() => {
    if (cmsState?.draft) setStudioDraft({ ...cmsState.draft });
  }, [cmsState?.draft]);

  useEffect(() => {
    setBannersDraft([...(websiteBanners || [])]);
  }, [websiteBanners]);

  // ==================== SHOPKEEPER PROFILE MANAGER STATE ====================
  const [selectedRetailerId, setSelectedRetailerId] = useState<string>(() => retailers[0]?.id || '');
  const [shopSearch, setShopSearch] = useState('');
  const [shopForm, setShopForm] = useState({
    shopName: '',
    ownerName: '',
    address: '',
    village: '',
    category: 'B',
    businessType: '',
    photoUrl: '',
    phone: '',
    email: '',
    gstNumber: '',
    descriptionNote: '',
    notifyShopkeeperOnApprove: true,
  });

  const selectedRetailer = useMemo(
    () => retailers.find((r) => r.id === selectedRetailerId) || retailers[0],
    [retailers, selectedRetailerId]
  );

  useEffect(() => {
    if (!selectedRetailer) return;
    setShopForm({
      shopName: selectedRetailer.shopName || '',
      ownerName: selectedRetailer.ownerName || '',
      address: selectedRetailer.address || '',
      village: selectedRetailer.village || '',
      category: selectedRetailer.category || 'B',
      businessType: selectedRetailer.businessType || '',
      photoUrl: selectedRetailer.photoUrl || '',
      phone: selectedRetailer.phone === 'PROTECTED' ? '' : selectedRetailer.phone || '',
      email: selectedRetailer.email || '',
      gstNumber: selectedRetailer.gstNumber || '',
      descriptionNote: '',
      notifyShopkeeperOnApprove: true,
    });
  }, [selectedRetailer?.id]);

  // ==================== SCHEME TEMPLATE DESIGNER STATE ====================
  const [editingSchemeId, setEditingSchemeId] = useState<string | null>(null);
  const [schemeForm, setSchemeForm] = useState<{
    templateKey: SchemeTemplateKey;
    titleEn: string;
    titleHi: string;
    brandOrCompany: string;
    productId: string;
    productName: string;
    logoUrl: string;
    productImageUrl: string;
    promoOfferText: string;
    displayMrpText: string;
    descriptionEn: string;
    descriptionHi: string;
    minOrderQtyText: string;
    termsAndConditions: string;
    bgColor: string;
    accentColor: string;
    textColor: string;
    fontStyle: SchemeTemplateRecord['fontStyle'];
    startDate: string;
    endDate: string;
    publishToWebsite: boolean;
    targetMode: SchemeTemplateRecord['targetMode'];
    targetRetailerIds: string[];
    targetCompany: string;
    targetProductId: string;
    popupFrequency: SchemeTemplateRecord['popupFrequency'];
  }>({
    templateKey: 'FESTIVAL_OFFER',
    titleEn: '',
    titleHi: '',
    brandOrCompany: 'Monika Industries',
    productId: '',
    productName: '',
    logoUrl: '',
    productImageUrl: '',
    promoOfferText: 'Buy 10 Cases Get 1 Free',
    displayMrpText: '',
    descriptionEn: '',
    descriptionHi: '',
    minOrderQtyText: 'Min 5 Cases',
    termsAndConditions: 'Valid till stock lasts on qualifying billing.',
    bgColor: '#7c2d12',
    accentColor: '#f59e0b',
    textColor: '#ffffff',
    fontStyle: 'BOLD_FESTIVAL',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '2026-12-31',
    publishToWebsite: true,
    targetMode: 'ALL_SHOPKEEPERS',
    targetRetailerIds: [],
    targetCompany: '',
    targetProductId: '',
    popupFrequency: 'ONCE_PER_DAY',
  });

  // ==================== PROMO & NOTICE STUDIO STATE ====================
  const [promoForm, setPromoForm] = useState({
    title: '',
    message: '',
    priority: 'INFO' as NonNullable<TargetedAnnouncement['priority']>,
    category: 'NEW_SCHEME' as NonNullable<TargetedAnnouncement['category']>,
    audience: 'ALL_SHOPKEEPERS' as AnnouncementAudience,
    targetIds: [] as string[],
    startDate: new Date().toISOString().slice(0, 10),
    expiryDate: '2026-12-31',
    popupEnabled: true,
  });

  // ==================== METRICS & SIDEBAR ====================
  const counts = useMemo(() => {
    const publishedSchemes = schemeTemplates.filter((s) => s.status === 'PUBLISHED').length;
    const pendingSchemes = schemeTemplates.filter((s) => s.status === 'PENDING_APPROVAL').length;
    const draftSchemes = schemeTemplates.filter((s) => s.status === 'DRAFT' || s.status === 'REJECTED').length;
    const activeBanners = websiteBanners.filter((b) => b.approvalStatus === 'PUBLISHED' && b.isActive).length;
    const pendingProfiles = profileUpdateRequests.filter((r) => r.status === 'PENDING').length;
    const totalSeen = schemeTemplates.reduce((acc, s) => acc + (s.seenCount || 0), 0);
    const totalRead = schemeTemplates.reduce((acc, s) => acc + (s.readCount || 0), 0);
    const totalClick = schemeTemplates.reduce((acc, s) => acc + (s.clickCount || 0), 0);
    return {
      publishedSchemes,
      pendingSchemes,
      draftSchemes,
      activeBanners,
      pendingProfiles,
      totalSeen,
      totalRead,
      totalClick,
    };
  }, [schemeTemplates, websiteBanners, profileUpdateRequests]);

  const iconByMenuKey: Record<string, React.ReactNode> = {
    DM_DASHBOARD: <LayoutDashboard className="w-4 h-4" />,
    DM_WEBSITE: <Globe className="w-4 h-4" />,
    DM_SHOPS: <Store className="w-4 h-4" />,
    DM_SCHEMES: <Sparkles className="w-4 h-4" />,
    DM_PROMOS: <Megaphone className="w-4 h-4" />,
    DM_ANALYTICS: <BarChart3 className="w-4 h-4" />,
    DM_TEAM_CHAT: <MessageSquare className="w-4 h-4" />,
  };

  const sidebarMenus: SidebarMenuNode[] = useMemo(
    () =>
      ROLE_MENU_REGISTRY.DESIGN_MANAGER.map((m) => ({
        ...m,
        icon: iconByMenuKey[m.key],
        badgeCount:
          m.key === 'DM_SCHEMES'
            ? counts.pendingSchemes || undefined
            : m.key === 'DM_SHOPS'
            ? counts.pendingProfiles || undefined
            : m.key === 'DM_WEBSITE'
            ? counts.activeBanners || undefined
            : m.key === 'DM_TEAM_CHAT'
            ? chatUnreadCount || undefined
            : undefined,
      })),
    [counts, chatUnreadCount]
  );

  // ==================== HANDLERS ====================
  const handleAddBanner = () => {
    if (!dp.manageBanners) {
      showMsg('err', 'Banner management permission is disabled.');
      return;
    }
    if (!newBanner.titleEn.trim()) {
      showMsg('err', 'Banner English Title is required.');
      return;
    }
    const item: WebsiteBannerItem = {
      id: `wb-${Date.now()}`,
      titleEn: newBanner.titleEn.trim(),
      titleHi: newBanner.titleHi.trim() || newBanner.titleEn.trim(),
      subtitleEn: newBanner.subtitleEn.trim() || undefined,
      imageUrl: newBanner.imageUrl.trim() || undefined,
      ctaLabel: newBanner.ctaLabel.trim() || 'View Offer',
      placement: newBanner.placement,
      startDate: newBanner.startDate,
      endDate: newBanner.endDate,
      approvalStatus: dp.publishContent ? 'PUBLISHED' : 'PENDING_APPROVAL',
      isActive: true,
      createdById: currentUser.id,
      createdByName: currentUser.name,
      createdAt: new Date().toISOString(),
    };
    setBannersDraft((prev) => [item, ...prev]);
    setNewBanner({
      titleEn: '',
      titleHi: '',
      subtitleEn: '',
      imageUrl: '',
      ctaLabel: 'Explore Offer',
      placement: 'HERO_TOP',
      startDate: new Date().toISOString().slice(0, 10),
      endDate: '2026-12-31',
    });
    showMsg('ok', 'Banner added to Website Studio draft. Click Save Draft or Publish Live to persist.');
  };

  const moveStudioSection = (index: number, delta: -1 | 1) => {
    const list = [...(studioDraft.sections || [])].sort((a, b) => a.order - b.order);
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const tmp = list[index];
    list[index] = list[target];
    list[target] = tmp;
    setStudioDraft((prev) => ({
      ...prev,
      sections: list.map((sec, idx) => ({ ...sec, order: idx + 1 })),
    }));
  };

  const handleSaveStudio = async (publishNow: boolean) => {
    if (publishNow && !dp.publishContent) {
      showMsg('err', 'Direct Publish permission is off. Save as Draft for Admin review.');
      return;
    }
    setBusy(true);
    const res = await saveWebsiteStudio({
      draft: studioDraft,
      websiteBanners: bannersDraft,
      publishNow,
    });
    setBusy(false);
    if (res.success) {
      showMsg('ok', publishNow ? 'Website Studio changes published live.' : 'Website Studio draft & banners saved.');
    } else {
      showMsg('err', res.error || 'Failed to save Website Studio.');
    }
  };

  const handleSaveScheme = async (mode: 'DRAFT' | 'SUBMIT' | 'PUBLISH_ADMIN') => {
    if (!schemeForm.titleEn.trim() || !schemeForm.brandOrCompany.trim()) {
      showMsg('err', 'Scheme English Title and Company / Brand Name are required.');
      return;
    }
    setBusy(true);
    const payload: Partial<SchemeTemplateRecord> & { submitForApproval?: boolean; publishImmediately?: boolean } = {
      templateKey: schemeForm.templateKey,
      titleEn: schemeForm.titleEn.trim(),
      titleHi: schemeForm.titleHi.trim() || schemeForm.titleEn.trim(),
      brandOrCompany: schemeForm.brandOrCompany.trim(),
      productId: schemeForm.productId || undefined,
      productName: schemeForm.productName || undefined,
      logoUrl: schemeForm.logoUrl || undefined,
      productImageUrl: schemeForm.productImageUrl || undefined,
      promoOfferText: schemeForm.promoOfferText.trim() || undefined,
      displayMrpText: schemeForm.displayMrpText.trim() || undefined,
      descriptionEn: schemeForm.descriptionEn.trim(),
      descriptionHi: schemeForm.descriptionHi.trim() || schemeForm.descriptionEn.trim(),
      minOrderQtyText: schemeForm.minOrderQtyText.trim() || undefined,
      termsAndConditions: schemeForm.termsAndConditions.trim() || undefined,
      bgColor: schemeForm.bgColor,
      accentColor: schemeForm.accentColor,
      textColor: schemeForm.textColor,
      fontStyle: schemeForm.fontStyle,
      startDate: schemeForm.startDate,
      endDate: schemeForm.endDate,
      publishToWebsite: schemeForm.publishToWebsite,
      targetMode: schemeForm.targetMode,
      targetRetailerIds: schemeForm.targetMode === 'SELECTED_SHOPKEEPERS' ? schemeForm.targetRetailerIds : undefined,
      targetCompany: schemeForm.targetMode === 'COMPANY_WISE' ? schemeForm.targetCompany || schemeForm.brandOrCompany : undefined,
      targetProductId: schemeForm.targetMode === 'PRODUCT_WISE' ? schemeForm.targetProductId || schemeForm.productId : undefined,
      popupFrequency: schemeForm.popupFrequency,
      submitForApproval: mode === 'SUBMIT',
      publishImmediately: mode === 'PUBLISH_ADMIN' && isAdmin,
    };

    const res = editingSchemeId
      ? await updateSchemeTemplate(editingSchemeId, payload)
      : await createSchemeTemplate(payload);

    if (res.success && editingSchemeId && mode === 'SUBMIT') {
      await submitSchemeTemplate(editingSchemeId);
    }
    setBusy(false);
    if (res.success) {
      showMsg(
        'ok',
        mode === 'PUBLISH_ADMIN'
          ? 'Scheme Template published live.'
          : mode === 'SUBMIT'
          ? 'Scheme Template submitted for Admin / Biller approval.'
          : 'Scheme Template saved as draft.'
      );
      setEditingSchemeId(null);
    } else {
      showMsg('err', res.error || 'Failed to save scheme template.');
    }
  };

  const handleLoadSchemeToEdit = (tpl: SchemeTemplateRecord) => {
    setEditingSchemeId(tpl.id);
    setSchemeForm({
      templateKey: tpl.templateKey,
      titleEn: tpl.titleEn,
      titleHi: tpl.titleHi,
      brandOrCompany: tpl.brandOrCompany,
      productId: tpl.productId || '',
      productName: tpl.productName || '',
      logoUrl: tpl.logoUrl || '',
      productImageUrl: tpl.productImageUrl || '',
      promoOfferText: tpl.promoOfferText || '',
      displayMrpText: tpl.displayMrpText || '',
      descriptionEn: tpl.descriptionEn,
      descriptionHi: tpl.descriptionHi,
      minOrderQtyText: tpl.minOrderQtyText || '',
      termsAndConditions: tpl.termsAndConditions || '',
      bgColor: tpl.bgColor,
      accentColor: tpl.accentColor,
      textColor: tpl.textColor,
      fontStyle: tpl.fontStyle,
      startDate: tpl.startDate,
      endDate: tpl.endDate,
      publishToWebsite: tpl.publishToWebsite,
      targetMode: tpl.targetMode,
      targetRetailerIds: tpl.targetRetailerIds || [],
      targetCompany: tpl.targetCompany || '',
      targetProductId: tpl.targetProductId || '',
      popupFrequency: tpl.popupFrequency,
    });
  };

  const handleSubmitProfileRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRetailer) return;
    setBusy(true);
    const proposed: Record<string, string> = {};
    if (shopForm.shopName.trim() && shopForm.shopName.trim() !== selectedRetailer.shopName) proposed.shopName = shopForm.shopName.trim();
    if (shopForm.ownerName.trim() && shopForm.ownerName.trim() !== selectedRetailer.ownerName) proposed.ownerName = shopForm.ownerName.trim();
    if (shopForm.address.trim() && shopForm.address.trim() !== selectedRetailer.address) proposed.address = shopForm.address.trim();
    if (shopForm.village.trim() && shopForm.village.trim() !== selectedRetailer.village) proposed.village = shopForm.village.trim();
    if (shopForm.category && shopForm.category !== selectedRetailer.category) proposed.category = shopForm.category;
    if (shopForm.businessType.trim() !== (selectedRetailer.businessType || '')) proposed.businessType = shopForm.businessType.trim();
    if (shopForm.photoUrl.trim() !== (selectedRetailer.photoUrl || '')) proposed.photoUrl = shopForm.photoUrl.trim();
    if (shopForm.phone.trim()) proposed.phone = shopForm.phone.trim();
    if (shopForm.email.trim() && shopForm.email.trim() !== (selectedRetailer.email || '')) proposed.email = shopForm.email.trim();
    if (shopForm.gstNumber.trim() && shopForm.gstNumber.trim() !== (selectedRetailer.gstNumber || '')) proposed.gstNumber = shopForm.gstNumber.trim();

    if (Object.keys(proposed).length === 0) {
      setBusy(false);
      showMsg('err', 'Modify at least one shop profile field before submitting.');
      return;
    }

    const res = await submitProfileUpdateRequest({
      retailerId: selectedRetailer.id,
      proposedValues: proposed,
      descriptionNote: shopForm.descriptionNote.trim() || undefined,
      notifyShopkeeperOnApprove: shopForm.notifyShopkeeperOnApprove,
    });
    setBusy(false);
    if (res.success) {
      showMsg('ok', `Profile update request for ${selectedRetailer.shopName} submitted to Admin review queue.`);
      setShopForm((prev) => ({ ...prev, descriptionNote: '' }));
    } else {
      showMsg('err', res.error || 'Submission failed.');
    }
  };

  const handleSavePromo = async (publishNow: boolean) => {
    if (!promoForm.title.trim() || !promoForm.message.trim()) {
      showMsg('err', 'Title and promotional message are required.');
      return;
    }
    setBusy(true);
    const res = await savePromoContent({
      title: promoForm.title.trim(),
      message: promoForm.message.trim(),
      priority: promoForm.priority,
      category: promoForm.category,
      audience: promoForm.audience,
      targetIds: promoForm.audience === 'SELECTED_SHOPKEEPERS' ? promoForm.targetIds : undefined,
      startDate: promoForm.startDate,
      expiryDate: promoForm.expiryDate,
      popupEnabled: promoForm.popupEnabled,
      submitForApproval: !publishNow,
      publishNow: publishNow && dp.publishContent,
    });
    setBusy(false);
    if (res.success) {
      showMsg('ok', publishNow && dp.publishContent ? 'Promotional notice published.' : 'Promotional notice sent for Admin approval.');
      setPromoForm((p) => ({ ...p, title: '', message: '' }));
    } else {
      showMsg('err', res.error || 'Failed to save promotional notice.');
    }
  };

  const filteredRetailers = useMemo(() => {
    const q = shopSearch.trim().toLowerCase();
    if (!q) return retailers;
    return retailers.filter(
      (r) =>
        r.shopName.toLowerCase().includes(q) ||
        r.ownerName.toLowerCase().includes(q) ||
        r.village.toLowerCase().includes(q) ||
        (r.retailerCode || '').toLowerCase().includes(q)
    );
  }, [retailers, shopSearch]);

  const distinctCompanies = useMemo(() => {
    const set = new Set<string>(['Monika Industries']);
    products.forEach((p) => {
      if (p.company) set.add(p.company);
    });
    companyDisplaySettings.forEach((c) => {
      if (c.companyName) set.add(c.companyName);
    });
    return Array.from(set);
  }, [products, companyDisplaySettings]);

  const statusTextClass = (st?: string) => {
    if (st === 'PUBLISHED' || st === 'APPROVED') return 'text-emerald-700 font-bold';
    if (st === 'PENDING_APPROVAL' || st === 'PENDING') return 'text-amber-700 font-bold';
    if (st === 'REJECTED') return 'text-rose-700 font-bold';
    return 'text-slate-600 font-semibold';
  };

  return (
    <RoleSidebarLayout
      roleTitle="Design & Scheme Studio"
      roleTitleHi="वेबसाइट डिज़ाइन व स्कीम पोर्टल"
      userName={currentUser.name}
      employeeId={currentUser.employeeId}
      menus={sidebarMenus}
      activeMenuKey={activeMenuKey}
      activeSubmenuKey={activeSubmenuKey}
      hideRestricted={false}
      onSelect={(mk, sk) => {
        setActiveMenuKey(mk);
        setActiveSubmenuKey(sk);
      }}
      headerActions={
        <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#13A89E] bg-[#13A89E]/12 border border-[#13A89E]/30 px-2.5 py-1 rounded-lg whitespace-nowrap shrink-0">
          <Lock className="w-3.5 h-3.5" /> Financials &amp; Billing Isolated
        </span>
      }
    >
      <div className="space-y-4 text-[var(--erp-text)] mi-animate-in">
      {feedback && (
        <div
          className={`px-4 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="text-[11px] underline cursor-pointer shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* ==================== 1. DM_DASHBOARD ==================== */}
      {activeMenuKey === 'DM_DASHBOARD' && (
        <div className="space-y-4">
          <div className="mi-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-[#142B3B] via-[#1B384C] to-[#203F52] text-white border-[#203F52]">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#E5B86B] mb-1">
                <Sparkles className="w-3.5 h-3.5" /> Creative &amp; Branding Studio
              </span>
              <h2 className="text-base sm:text-lg font-bold text-white">
                Website Design Manager &amp; Creative Scheme Hub
              </h2>
              <p className="text-xs text-[#C8D8E2] mt-0.5">
                {companySettings.companyName} · Manage homepage layout, banners, promotional scheme creatives &amp; shopkeeper info requests. Credit limits, ledgers, BUSY bills and ERP order rates remain strictly hidden.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveMenuKey('DM_SCHEMES');
                  setActiveSubmenuKey('DM_SCH_TEMPLATES');
                }}
                className="mi-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" /> New Scheme Creative
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveMenuKey('DM_WEBSITE');
                  setActiveSubmenuKey('DM_WEB_SECTIONS');
                }}
                className="px-3.5 py-2 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5" /> Open Website Studio
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <SparkKpiCard
              title="Published Schemes"
              value={counts.publishedSchemes.toLocaleString('en-IN')}
              subtitle={`${counts.pendingSchemes} pending approval`}
              tone="teal"
              icon={<Sparkles className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('DM_SCHEMES');
                setActiveSubmenuKey('DM_SCH_TEMPLATES');
              }}
            />
            <SparkKpiCard
              title="Active Web Banners"
              value={counts.activeBanners.toLocaleString('en-IN')}
              subtitle={`${websiteBanners.length} total banners`}
              tone="navy"
              icon={<Globe className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('DM_WEBSITE');
                setActiveSubmenuKey('DM_WEB_SECTIONS');
              }}
            />
            <SparkKpiCard
              title="Shop Edit Requests"
              value={counts.pendingProfiles.toLocaleString('en-IN')}
              subtitle={`${profileUpdateRequests.length} total submitted`}
              tone="gold"
              icon={<Store className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('DM_SHOPS');
                setActiveSubmenuKey('DM_SHOPS_PROFILE');
              }}
            />
            <SparkKpiCard
              title="Scheme Impressions"
              value={counts.totalSeen.toLocaleString('en-IN')}
              subtitle={`${counts.totalRead} reads · ${counts.totalClick} clicks`}
              tone="surface"
              icon={<BarChart3 className="w-4 h-4" />}
              onClick={() => {
                setActiveMenuKey('DM_ANALYTICS');
                setActiveSubmenuKey('DM_ANA_OVERVIEW');
              }}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="mi-card p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2">
                <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#13A89E]" /> Assigned Design Permissions (12)
                </h3>
                <span className="text-[11px] font-mono text-[var(--erp-muted)]">{isAdmin ? 'ADMIN FULL' : 'ROLE PROFILE'}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {PERMISSION_LABELS.map((perm) => {
                  const enabled = dp[perm.key];
                  return (
                    <div
                      key={perm.key}
                      className="flex items-center justify-between px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                    >
                      <span className="text-[var(--erp-text)] font-medium truncate pr-2">{perm.label}</span>
                      <span className={`font-mono text-[11px] font-bold shrink-0 ${enabled ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--erp-muted)]'}`}>
                        {enabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mi-card p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2">
                <h3 className="text-sm font-bold text-[var(--erp-text)]">Recent Approval Pipeline</h3>
                <span className="text-[11px] text-[var(--erp-muted)]">Drafts: {counts.draftSchemes}</span>
              </div>
              <div className="divide-y divide-[var(--erp-border)] text-xs">
                {schemeTemplates.slice(0, 5).map((st) => (
                  <div key={st.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--erp-text)] truncate">{st.titleEn}</p>
                      <p className="text-[11px] text-[var(--erp-muted)] truncate">
                        {st.brandOrCompany} · {st.templateKey.replace(/_/g, ' ')} · {st.startDate} → {st.endDate}
                      </p>
                    </div>
                    <span className={`text-[11px] font-mono shrink-0 ${statusTextClass(st.status)}`}>{st.status}</span>
                  </div>
                ))}
                {schemeTemplates.length === 0 && (
                  <p className="py-6 text-center text-[var(--erp-muted)]">No scheme templates created yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. DM_WEBSITE ==================== */}
      {activeMenuKey === 'DM_WEBSITE' && (
        <div className="space-y-4">
          <div className="mi-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSubmenuKey('DM_WEB_SECTIONS')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSubmenuKey !== 'DM_WEB_PREVIEW' && activeSubmenuKey !== 'DM_WEB_PATTERN' && activeSubmenuKey !== 'DM_WEB_CATALOGUES' && activeSubmenuKey !== 'DM_WEB_CONTACT'
                    ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                    : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)]'
                }`}
              >
                Studio Sections &amp; Banners
              </button>
              <button
                type="button"
                onClick={() => setActiveSubmenuKey('DM_WEB_PATTERN')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  activeSubmenuKey === 'DM_WEB_PATTERN'
                    ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                    : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Product Display Pattern
              </button>
              <button
                type="button"
                onClick={() => setActiveSubmenuKey('DM_WEB_CATALOGUES')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                  activeSubmenuKey === 'DM_WEB_CATALOGUES'
                    ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                    : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)]'
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> Catalogue PDFs
              </button>
              {dp.editContactFooterInfo && (
                <button
                  type="button"
                  onClick={() => setActiveSubmenuKey('DM_WEB_CONTACT')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                    activeSubmenuKey === 'DM_WEB_CONTACT'
                      ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                      : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)]'
                  }`}
                >
                  Contact &amp; Shopkeeper Info
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveSubmenuKey('DM_WEB_PREVIEW')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSubmenuKey === 'DM_WEB_PREVIEW'
                    ? 'bg-[#142B3B] text-white border-[#142B3B] dark:bg-[#13A89E] dark:border-[#13A89E]'
                    : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)]'
                }`}
              >
                Live Desktop / Mobile Preview
              </button>
            </div>
            {activeSubmenuKey !== 'DM_WEB_CATALOGUES' && activeSubmenuKey !== 'DM_WEB_CONTACT' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleSaveStudio(false)}
                  className="mi-btn-outline px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Save className="w-3.5 h-3.5" /> Save Studio Draft
                </button>
                <button
                  type="button"
                  disabled={busy || !dp.publishContent}
                  onClick={() => handleSaveStudio(true)}
                  className="mi-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Send className="w-3.5 h-3.5" /> {dp.publishContent ? 'Publish Live' : 'Publish Requires Admin Approval'}
                </button>
              </div>
            )}
          </div>

          {activeSubmenuKey === 'DM_WEB_PATTERN' ? (
            <div className="mi-card p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--erp-text)]">Public Product Display Pattern Designer</h3>
                  <p className="text-xs text-[var(--erp-muted)]">
                    Configure how products appear on the public website (Grid, Slider, Carousel, Category-Wise, Featured Cards, Brand-Wise, Compact List) without exposing prices.
                  </p>
                </div>
              </div>
              <ProductDisplayPatternEditor
                value={studioDraft.productDisplayPattern}
                onChange={(nextPattern) => setStudioDraft((p) => ({ ...p, productDisplayPattern: nextPattern }))}
                products={products}
                disabled={!dp.editWebsiteLayout}
              />
            </div>
          ) : activeSubmenuKey === 'DM_WEB_CATALOGUES' ? (
            <AdminCataloguePdfTab isDesignPortal={!isAdmin} />
          ) : activeSubmenuKey === 'DM_WEB_CONTACT' ? (
            <DesignContactAndNoticeEditor onNotify={(msg) => showMsg('ok', msg)} />
          ) : activeSubmenuKey === 'DM_WEB_PREVIEW' ? (
            <div className="mi-card p-4 space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[var(--erp-text)]">Responsive Storefront Preview</h3>
                  <p className="text-xs text-[var(--erp-muted)]">Preview draft headline, announcement bar, theme palette &amp; active banners</p>
                </div>
                <div className="flex items-center gap-1 bg-[var(--erp-surface-2)] p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('DESKTOP')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      previewViewport === 'DESKTOP' ? 'bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-xs' : 'text-[var(--erp-muted)]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" /> Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewViewport('MOBILE')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                      previewViewport === 'MOBILE' ? 'bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-xs' : 'text-[var(--erp-muted)]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" /> Mobile
                  </button>
                </div>
              </div>

              <div className={`mx-auto border border-[var(--erp-border)] rounded-2xl overflow-hidden bg-[var(--erp-surface-2)] transition-all ${previewViewport === 'MOBILE' ? 'max-w-sm' : 'w-full'}`}>
                {studioDraft.showAnnouncementBanner !== false && studioDraft.frontPageAnnouncement && (
                  <div
                    className="px-4 py-2 text-xs font-bold text-white text-center"
                    style={{ backgroundColor: studioDraft.accentColor || '#13A89E' }}
                  >
                    {studioDraft.announcementBadgeText ? `${studioDraft.announcementBadgeText} · ` : ''}
                    {studioDraft.frontPageAnnouncement}
                  </div>
                )}
                <div
                  className="p-6 text-white space-y-3"
                  style={{ backgroundColor: studioDraft.primaryColor || '#142B3B' }}
                >
                  <div className="flex items-center gap-3">
                    {studioDraft.logoUrl && (
                      <img src={studioDraft.logoUrl} alt="Logo" className="w-10 h-10 rounded-lg object-cover bg-white" />
                    )}
                    <div>
                      <p className="text-[11px] uppercase tracking-wider opacity-80">{companySettings.companyName}</p>
                      <h4 className="text-lg sm:text-2xl font-black leading-tight">
                        {studioDraft.frontPageHeadline || companySettings.frontPageHeadline}
                      </h4>
                    </div>
                  </div>
                  <p className="text-xs sm:text-sm opacity-90 max-w-2xl">
                    {studioDraft.frontPageSubheading || companySettings.frontPageSubheading}
                  </p>
                  {studioDraft.heroBannerUrl && (
                    <img src={studioDraft.heroBannerUrl} alt="Hero Banner" className="w-full h-32 rounded-xl object-cover border border-white/20" />
                  )}
                </div>
                <div className="p-4 space-y-3 bg-[var(--erp-surface)]">
                  {studioDraft.productDisplayPattern && (
                    <div className="p-2.5 rounded-xl bg-[#13A89E]/10 border border-[#13A89E]/25 text-xs flex items-center justify-between">
                      <span className="font-bold text-[var(--erp-text)]">
                        Catalog Pattern: {studioDraft.productDisplayPattern.layout}
                      </span>
                      <span className="font-mono text-[11px] text-[#13A89E]">
                        {studioDraft.productDisplayPattern.columnsDesktop} Desktop / {studioDraft.productDisplayPattern.columnsMobile} Mobile Cols
                      </span>
                    </div>
                  )}
                  <p className="text-xs font-bold text-[var(--erp-text)]">Configured Website Banners ({bannersDraft.filter((b) => b.isActive).length} active)</p>
                  <div className={`grid gap-3 ${previewViewport === 'MOBILE' ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2'}`}>
                    {bannersDraft.filter((b) => b.isActive).map((b) => (
                      <div key={b.id} className="border border-[var(--erp-border)] rounded-xl p-3 bg-[var(--erp-surface-2)] flex items-center gap-3">
                        {b.imageUrl ? (
                          <img src={b.imageUrl} alt={b.titleEn} className="w-16 h-16 rounded-lg object-cover shrink-0 border border-[var(--erp-border)]" />
                        ) : (
                          <div className="w-16 h-16 rounded-lg bg-[var(--erp-border)] flex items-center justify-center shrink-0">
                            <ImageIcon className="w-5 h-5 text-[var(--erp-muted)]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[10px] font-mono text-[var(--erp-muted)]">{b.placement} · {b.approvalStatus}</p>
                          <p className="text-xs font-bold text-[var(--erp-text)] truncate">{b.titleEn}</p>
                          <p className="text-[11px] text-[var(--erp-muted)] truncate">{b.titleHi}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 border-t border-[var(--erp-border)] text-[11px] text-[var(--erp-muted)] flex flex-wrap justify-between gap-2">
                    <span>{studioDraft.footerText || companySettings.address}</span>
                    <span>Helpline: {studioDraft.contactPhone || companySettings.adminPhone}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              <div className="mi-card p-4 space-y-3 text-xs">
                <h3 className="text-sm font-bold text-[var(--erp-text)] border-b border-[var(--erp-border)] pb-2">
                  Homepage Layout, Colors &amp; Content
                </h3>
                {!dp.editWebsiteLayout && (
                  <p className="text-amber-600 dark:text-amber-400 font-semibold">Edit Website Layout permission is disabled by Admin.</p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Storefront Template</label>
                    <select
                      disabled={!dp.editWebsiteLayout}
                      value={studioDraft.templateId || 'FMCG_DISTRIBUTOR'}
                      onChange={(e) => setStudioDraft((p) => ({ ...p, templateId: e.target.value as CmsTemplateId }))}
                      className="mi-input w-full"
                    >
                      <option value="FMCG_DISTRIBUTOR">FMCG Distributor</option>
                      <option value="WHOLESALE_PORTAL">Wholesale Portal</option>
                      <option value="PAPER_CUP_MFG">Paper Cup Manufacturing</option>
                      <option value="DISPOSABLE_TRADING">Disposable Trading</option>
                      <option value="CORPORATE_BUSINESS">Corporate Business</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Primary Color</label>
                    <input
                      type="color"
                      disabled={!dp.editWebsiteLayout}
                      value={studioDraft.primaryColor || '#142B3B'}
                      onChange={(e) => setStudioDraft((p) => ({ ...p, primaryColor: e.target.value }))}
                      className="mi-input w-full h-9 px-1 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Accent Color</label>
                    <input
                      type="color"
                      disabled={!dp.editWebsiteLayout}
                      value={studioDraft.accentColor || '#13A89E'}
                      onChange={(e) => setStudioDraft((p) => ({ ...p, accentColor: e.target.value }))}
                      className="mi-input w-full h-9 px-1 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Hero Headline</label>
                  <input
                    type="text"
                    disabled={!dp.editWebsiteLayout}
                    value={studioDraft.frontPageHeadline || ''}
                    onChange={(e) => setStudioDraft((p) => ({ ...p, frontPageHeadline: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Hero Subheading</label>
                  <textarea
                    rows={2}
                    disabled={!dp.editWebsiteLayout}
                    value={studioDraft.frontPageSubheading || ''}
                    onChange={(e) => setStudioDraft((p) => ({ ...p, frontPageSubheading: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Announcement Badge</label>
                    <input
                      type="text"
                      disabled={!dp.editWebsiteLayout}
                      value={studioDraft.announcementBadgeText || ''}
                      onChange={(e) => setStudioDraft((p) => ({ ...p, announcementBadgeText: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Logo Upload (Crop / Persistent)</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        disabled={!dp.uploadWebsiteMedia}
                        value={studioDraft.logoUrl || ''}
                        onChange={(e) => setStudioDraft((p) => ({ ...p, logoUrl: e.target.value }))}
                        placeholder="https://... or upload"
                        className="mi-input flex-1 min-w-0"
                      />
                      {dp.uploadWebsiteMedia && (
                        <>
                          <button
                            type="button"
                            onClick={() => setStudioCropTarget('logoUrl')}
                            className="mi-btn-primary px-2.5 py-2 shrink-0 inline-flex items-center gap-1 font-bold"
                            title="Camera / Gallery / Crop"
                          >
                            <Camera className="w-3.5 h-3.5" /> Crop
                          </button>
                          <label className="mi-btn-outline px-2 py-2 shrink-0 inline-flex items-center gap-1 font-bold">
                            <Upload className="w-3.5 h-3.5" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const url = await readImageAsDataUrl(file);
                                  setStudioDraft((p) => ({ ...p, logoUrl: url }));
                                }
                              }}
                            />
                          </label>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Hero Banner Image (Upload &amp; Crop)</label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      disabled={!dp.uploadWebsiteMedia}
                      value={studioDraft.heroBannerUrl || ''}
                      onChange={(e) => setStudioDraft((p) => ({ ...p, heroBannerUrl: e.target.value }))}
                      placeholder="https://... or upload hero banner"
                      className="mi-input flex-1 min-w-0"
                    />
                    {dp.uploadWebsiteMedia && (
                      <button
                        type="button"
                        onClick={() => setStudioCropTarget('heroBannerUrl')}
                        className="mi-btn-primary px-2.5 py-2 shrink-0 inline-flex items-center gap-1 font-bold"
                      >
                        <Camera className="w-3.5 h-3.5" /> Crop Hero
                      </button>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Top Announcement Text</label>
                  <input
                    type="text"
                    disabled={!dp.editWebsiteLayout}
                    value={studioDraft.frontPageAnnouncement || ''}
                    onChange={(e) => setStudioDraft((p) => ({ ...p, frontPageAnnouncement: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 border-t border-[var(--erp-border)]">
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Contact Helpline</label>
                    <input
                      type="text"
                      disabled={!dp.editContactFooterInfo}
                      value={studioDraft.contactPhone || ''}
                      onChange={(e) => setStudioDraft((p) => ({ ...p, contactPhone: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Footer Note</label>
                    <input
                      type="text"
                      disabled={!dp.editContactFooterInfo}
                      value={studioDraft.footerText || ''}
                      onChange={(e) => setStudioDraft((p) => ({ ...p, footerText: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                </div>

                {/* Section Order & Visibility Controls */}
                {Array.isArray(studioDraft.sections) && studioDraft.sections.length > 0 && (
                  <div className="pt-2 border-t border-[var(--erp-border)] space-y-2">
                    <div className="font-bold text-[var(--erp-text)]">Homepage Sections Order &amp; Visibility</div>
                    <div className="space-y-1.5 max-h-52 overflow-y-auto">
                      {[...studioDraft.sections]
                        .sort((a, b) => a.order - b.order)
                        .map((sec, idx, arr) => (
                          <div
                            key={sec.id}
                            className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2"
                          >
                            <span className="font-semibold text-[var(--erp-text)] truncate">
                              {idx + 1}. {sec.label}
                            </span>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                disabled={!dp.editWebsiteLayout || idx === 0}
                                onClick={() => moveStudioSection(idx, -1)}
                                className="p-1 rounded border border-[var(--erp-border)] disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={!dp.editWebsiteLayout || idx === arr.length - 1}
                                onClick={() => moveStudioSection(idx, 1)}
                                className="p-1 rounded border border-[var(--erp-border)] disabled:opacity-40 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={!dp.editWebsiteLayout}
                                onClick={() =>
                                  setStudioDraft((p) => ({
                                    ...p,
                                    sections: (p.sections || []).map((s) =>
                                      s.id === sec.id ? { ...s, visible: !s.visible } : s
                                    ),
                                  }))
                                }
                                className={`px-2 py-0.5 rounded text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer ${
                                  sec.visible ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'
                                }`}
                              >
                                {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                {sec.visible ? 'ON' : 'OFF'}
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Banners Manager */}
              <div className="mi-card p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2">
                  <h3 className="text-sm font-bold text-[var(--erp-text)]">Website Banners Manager</h3>
                  <span className="font-mono text-[11px] text-[var(--erp-muted)]">{bannersDraft.length} banners</span>
                </div>
                {dp.manageBanners ? (
                  <div className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Banner Title (English) *"
                        value={newBanner.titleEn}
                        onChange={(e) => setNewBanner((p) => ({ ...p, titleEn: e.target.value }))}
                        className="mi-input"
                      />
                      <input
                        type="text"
                        placeholder="Banner Title (Hindi)"
                        value={newBanner.titleHi}
                        onChange={(e) => setNewBanner((p) => ({ ...p, titleHi: e.target.value }))}
                        className="mi-input"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={newBanner.placement}
                        onChange={(e) => setNewBanner((p) => ({ ...p, placement: e.target.value as WebsiteBannerItem['placement'] }))}
                        className="mi-input"
                      >
                        <option value="HERO_TOP">Hero Top</option>
                        <option value="MID_SHOWCASE">Mid Showcase</option>
                        <option value="SCHEME_STRIP">Scheme Strip</option>
                        <option value="POPUP">Popup Banner</option>
                      </select>
                      <input
                        type="date"
                        value={newBanner.startDate}
                        onChange={(e) => setNewBanner((p) => ({ ...p, startDate: e.target.value }))}
                        className="mi-input font-mono"
                      />
                      <input
                        type="date"
                        value={newBanner.endDate}
                        onChange={(e) => setNewBanner((p) => ({ ...p, endDate: e.target.value }))}
                        className="mi-input font-mono"
                      />
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="Banner Image URL or upload"
                        value={newBanner.imageUrl}
                        onChange={(e) => setNewBanner((p) => ({ ...p, imageUrl: e.target.value }))}
                        className="mi-input flex-1 min-w-0"
                      />
                      {dp.uploadWebsiteMedia && (
                        <>
                          <button
                            type="button"
                            onClick={() => setStudioCropTarget('newBanner')}
                            className="mi-btn-outline px-2.5 py-2 shrink-0 inline-flex items-center gap-1 font-bold"
                          >
                            <Camera className="w-3.5 h-3.5" /> Crop
                          </button>
                          <label className="mi-btn-outline px-2.5 py-2 shrink-0 inline-flex items-center gap-1 font-bold">
                            <Upload className="w-3.5 h-3.5" />
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  const url = await readImageAsDataUrl(file);
                                  setNewBanner((p) => ({ ...p, imageUrl: url }));
                                }
                              }}
                            />
                          </label>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={handleAddBanner}
                        className="mi-btn-primary px-3.5 py-2 whitespace-nowrap shrink-0"
                      >
                        + Add Banner
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-amber-600 dark:text-amber-400 font-semibold">Banner management permission is disabled.</p>
                )}

                <div className="divide-y divide-[var(--erp-border)] max-h-80 overflow-y-auto">
                  {bannersDraft.map((b) => (
                    <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[var(--erp-text)] truncate">{b.titleEn}</p>
                        <p className="text-[11px] text-[var(--erp-muted)]">
                          {b.placement} · {b.startDate} → {b.endDate} · <span className={statusTextClass(b.approvalStatus)}>{b.approvalStatus}</span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setBannersDraft((prev) =>
                              prev.map((x) => (x.id === b.id ? { ...x, isActive: !x.isActive } : x))
                            )
                          }
                          className="mi-btn-outline px-2 py-1 text-[11px]"
                        >
                          {b.isActive ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setBannersDraft((prev) => prev.filter((x) => x.id !== b.id))}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Remove banner"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== 3. DM_SHOPS ==================== */}
      {activeMenuKey === 'DM_SHOPS' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <div className="xl:col-span-7 mi-card p-4 space-y-4 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[var(--erp-text)]">Shopkeeper Profile Update Request</h3>
                <p className="text-[11px] text-[var(--erp-muted)]">
                  Non-financial profile edits only (submitted to Admin approval queue). Credit limits &amp; ledger dues remain hidden.
                </p>
              </div>
              <input
                type="text"
                placeholder="Search shop / village..."
                value={shopSearch}
                onChange={(e) => setShopSearch(e.target.value)}
                className="mi-input w-full sm:w-52"
              />
            </div>

            {!dp.editShopkeeperProfileInfo ? (
              <p className="text-amber-600 dark:text-amber-400 font-semibold py-6 text-center">Shopkeeper Profile editing permission is disabled by Admin.</p>
            ) : (
              <form onSubmit={handleSubmitProfileRequest} className="space-y-3">
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Select Shopkeeper</label>
                  <select
                    value={selectedRetailerId}
                    onChange={(e) => setSelectedRetailerId(e.target.value)}
                    className="mi-input w-full font-semibold"
                  >
                    {filteredRetailers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.shopName} — {r.ownerName} ({r.village})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Shop Name</label>
                    <input
                      type="text"
                      value={shopForm.shopName}
                      onChange={(e) => setShopForm((p) => ({ ...p, shopName: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Owner Name</label>
                    <input
                      type="text"
                      value={shopForm.ownerName}
                      onChange={(e) => setShopForm((p) => ({ ...p, ownerName: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Village / Town</label>
                    <input
                      type="text"
                      value={shopForm.village}
                      onChange={(e) => setShopForm((p) => ({ ...p, village: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Business Type</label>
                    <input
                      type="text"
                      placeholder="Wholesale / Kirana / Bakery"
                      value={shopForm.businessType}
                      onChange={(e) => setShopForm((p) => ({ ...p, businessType: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Full Shop Address</label>
                  <input
                    type="text"
                    value={shopForm.address}
                    onChange={(e) => setShopForm((p) => ({ ...p, address: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10">
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">New Phone (Admin Review)</label>
                    <input
                      type="text"
                      placeholder="Leave blank if unchanged"
                      value={shopForm.phone}
                      onChange={(e) => setShopForm((p) => ({ ...p, phone: e.target.value }))}
                      className="mi-input w-full font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Email</label>
                    <input
                      type="email"
                      value={shopForm.email}
                      onChange={(e) => setShopForm((p) => ({ ...p, email: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">GST Number</label>
                    <input
                      type="text"
                      value={shopForm.gstNumber}
                      onChange={(e) => setShopForm((p) => ({ ...p, gstNumber: e.target.value }))}
                      className="mi-input w-full font-mono uppercase"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Shop Photo URL / Upload</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={shopForm.photoUrl}
                        onChange={(e) => setShopForm((p) => ({ ...p, photoUrl: e.target.value }))}
                        className="mi-input flex-1 min-w-0"
                      />
                      {dp.uploadWebsiteMedia && (
                        <label className="mi-btn-outline px-2.5 py-2 shrink-0 inline-flex items-center font-bold">
                          <Upload className="w-3.5 h-3.5" />
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const url = await readImageAsDataUrl(file);
                                setShopForm((p) => ({ ...p, photoUrl: url }));
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Change Reason / Note</label>
                    <input
                      type="text"
                      placeholder="Updated shop signboard photo / address correction"
                      value={shopForm.descriptionNote}
                      onChange={(e) => setShopForm((p) => ({ ...p, descriptionNote: e.target.value }))}
                      className="mi-input w-full"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-[var(--erp-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shopForm.notifyShopkeeperOnApprove}
                      onChange={(e) => setShopForm((p) => ({ ...p, notifyShopkeeperOnApprove: e.target.checked }))}
                    />
                    Notify Shopkeeper after Admin approval
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="mi-btn-primary px-4 py-2 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" /> Submit Update for Admin Approval
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Submitted Profile Requests Log */}
          <div className="xl:col-span-5 mi-card p-4 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-[var(--erp-text)] border-b border-[var(--erp-border)] pb-2">
              Submitted Profile Update Requests ({profileUpdateRequests.length})
            </h3>
            <div className="divide-y divide-[var(--erp-border)] max-h-[540px] overflow-y-auto">
              {profileUpdateRequests.map((req) => (
                <div key={req.id} className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--erp-text)]">{req.shopName}</span>
                    <span className={`font-mono text-[11px] ${statusTextClass(req.status)}`}>{req.status}</span>
                  </div>
                  <div className="space-y-1 text-[11px]">
                    {Object.keys(req.proposedValues).map((field) => (
                      <div key={field} className="font-mono text-[var(--erp-muted)]">
                        <span className="font-bold text-[var(--erp-text)]">{field}:</span>{' '}
                        <span className="text-rose-500 line-through">
                          {String((req.oldValues as Record<string, unknown>)[field] || '—')}
                        </span>{' '}
                        →{' '}
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          {String((req.proposedValues as Record<string, unknown>)[field] || '—')}
                        </span>
                      </div>
                    ))}
                  </div>
                  {req.reviewNote && <p className="text-[11px] text-[var(--erp-muted)]">Review: {req.reviewNote}</p>}
                </div>
              ))}
              {profileUpdateRequests.length === 0 && (
                <p className="py-8 text-center text-[var(--erp-muted)]">No shopkeeper profile update requests yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. DM_SCHEMES ==================== */}
      {activeMenuKey === 'DM_SCHEMES' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Scheme Builder Form */}
            <div className="xl:col-span-7 mi-card p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2">
                <div>
                  <h3 className="text-sm font-bold text-[var(--erp-text)]">
                    {editingSchemeId ? 'Edit Scheme Creative Template' : 'Create Promotional Scheme Template'}
                  </h3>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    Creative Promotional Display Only — completely isolated from BUSY billing &amp; ERP item rates.
                  </p>
                </div>
                {editingSchemeId && (
                  <button
                    type="button"
                    onClick={() => setEditingSchemeId(null)}
                    className="text-xs font-bold text-[#13A89E] underline cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {TEMPLATE_OPTIONS.map((tpl) => {
                  const active = schemeForm.templateKey === tpl.key;
                  return (
                    <button
                      key={tpl.key}
                      type="button"
                      onClick={() =>
                        setSchemeForm((p) => ({
                          ...p,
                          templateKey: tpl.key,
                          bgColor: tpl.defaultBg,
                          accentColor: tpl.defaultAccent,
                          textColor: tpl.defaultText,
                        }))
                      }
                      className={`px-2 py-2 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'border-[#13A89E] bg-[#142B3B] text-white'
                          : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] hover:border-[#13A89E]/50'
                      }`}
                    >
                      <p className="text-[11px] font-bold truncate">{tpl.label}</p>
                      <p className={`text-[10px] truncate ${active ? 'text-[#E5B86B]' : 'text-[var(--erp-muted)]'}`}>{tpl.hindi}</p>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Scheme Title (English) *</label>
                  <input
                    type="text"
                    value={schemeForm.titleEn}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, titleEn: e.target.value }))}
                    placeholder="Monsoon Super Carton Bonanza"
                    className="mi-input w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Scheme Title (Hindi)</label>
                  <input
                    type="text"
                    value={schemeForm.titleHi}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, titleHi: e.target.value }))}
                    placeholder="मानसून सुपर कार्टन धमाका"
                    className="mi-input w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Company / Brand Name *</label>
                  <input
                    type="text"
                    list="dm-company-list"
                    value={schemeForm.brandOrCompany}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, brandOrCompany: e.target.value }))}
                    className="mi-input w-full"
                  />
                  <datalist id="dm-company-list">
                    {distinctCompanies.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Link Product (Optional — Names Only)</label>
                  <select
                    value={schemeForm.productId}
                    onChange={(e) => {
                      const prod = products.find((pr) => pr.id === e.target.value);
                      setSchemeForm((p) => ({
                        ...p,
                        productId: e.target.value,
                        productName: prod?.name || '',
                        brandOrCompany: prod?.company || p.brandOrCompany,
                      }));
                    }}
                    className="mi-input w-full"
                  >
                    <option value="">-- Any / Company-wide Creative --</option>
                    {products.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.name} ({pr.company})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Promotional Offer Text (Creative Display Only)</label>
                  <input
                    type="text"
                    value={schemeForm.promoOfferText}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, promoOfferText: e.target.value }))}
                    placeholder="Buy 10 Cases Get 1 Free"
                    className="mi-input w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Display MRP Label (Promotional Only)</label>
                  <input
                    type="text"
                    value={schemeForm.displayMrpText}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, displayMrpText: e.target.value }))}
                    placeholder="MRP Pack ₹10 / ₹20"
                    className="mi-input w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Description (English)</label>
                  <textarea
                    rows={2}
                    value={schemeForm.descriptionEn}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, descriptionEn: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Description (Hindi)</label>
                  <textarea
                    rows={2}
                    value={schemeForm.descriptionHi}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, descriptionHi: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Target Audience</label>
                  <select
                    value={schemeForm.targetMode}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, targetMode: e.target.value as SchemeTemplateRecord['targetMode'] }))}
                    className="mi-input w-full"
                  >
                    <option value="ALL_SHOPKEEPERS">All Shopkeepers</option>
                    <option value="SELECTED_SHOPKEEPERS">Selected Shops</option>
                    <option value="COMPANY_WISE">Company Buyers</option>
                    <option value="PRODUCT_WISE">Product Buyers</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Popup Frequency</label>
                  <select
                    value={schemeForm.popupFrequency}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, popupFrequency: e.target.value as SchemeTemplateRecord['popupFrequency'] }))}
                    className="mi-input w-full"
                  >
                    <option value="ONCE_PER_DAY">Once Per Day</option>
                    <option value="EVERY_LOGIN">Every Login</option>
                    <option value="FIRST_TIME_ONLY">First Time Only</option>
                    <option value="BANNER_ONLY">Banner Only (No Popup)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Start Date</label>
                  <input
                    type="date"
                    value={schemeForm.startDate}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="mi-input w-full font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">End Date</label>
                  <input
                    type="date"
                    value={schemeForm.endDate}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, endDate: e.target.value }))}
                    className="mi-input w-full font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 items-end">
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">BG Color</label>
                  <input
                    type="color"
                    value={schemeForm.bgColor}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, bgColor: e.target.value }))}
                    className="mi-input w-full h-9 px-1 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Accent</label>
                  <input
                    type="color"
                    value={schemeForm.accentColor}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, accentColor: e.target.value }))}
                    className="mi-input w-full h-9 px-1 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Text</label>
                  <input
                    type="color"
                    value={schemeForm.textColor}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, textColor: e.target.value }))}
                    className="mi-input w-full h-9 px-1 cursor-pointer"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Typography Style</label>
                  <select
                    value={schemeForm.fontStyle}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, fontStyle: e.target.value as SchemeTemplateRecord['fontStyle'] }))}
                    className="mi-input w-full"
                  >
                    <option value="MODERN">Modern Clean</option>
                    <option value="BOLD_FESTIVAL">Bold Festival</option>
                    <option value="CLASSIC">Classic Trade</option>
                    <option value="CLEAN_MINIMAL">Minimal Card</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--erp-border)]">
                <label className="inline-flex items-center gap-2 font-semibold text-[var(--erp-text)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={schemeForm.publishToWebsite}
                    onChange={(e) => setSchemeForm((p) => ({ ...p, publishToWebsite: e.target.checked }))}
                  />
                  Show on Public Website Landing Showcase once Published
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy || (!dp.createSchemeTemplates && !editingSchemeId) || (Boolean(editingSchemeId) && !dp.editSchemeTemplates)}
                    onClick={() => handleSaveScheme('DRAFT')}
                    className="mi-btn-outline px-3.5 py-2 whitespace-nowrap shrink-0"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={busy || !dp.submitSchemesForApproval}
                    onClick={() => handleSaveScheme('SUBMIT')}
                    className="mi-btn-secondary px-3.5 py-2 whitespace-nowrap shrink-0"
                  >
                    Submit for Approval
                  </button>
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSaveScheme('PUBLISH_ADMIN')}
                      className="mi-btn-primary px-3.5 py-2 whitespace-nowrap shrink-0"
                    >
                      Admin Publish Live
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Live Scheme Card Preview */}
            <div className="xl:col-span-5 mi-card p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-2">
                <h3 className="text-sm font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#13A89E]" /> Live Creative Preview
                </h3>
                <span className="text-[11px] font-mono text-[var(--erp-muted)]">{schemeForm.fontStyle}</span>
              </div>
              <div
                className="rounded-2xl p-5 border border-[var(--erp-border)] space-y-3"
                style={{ backgroundColor: schemeForm.bgColor, color: schemeForm.textColor }}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
                  <span style={{ color: schemeForm.accentColor }}>{schemeForm.brandOrCompany || 'Brand'}</span>
                  <span className="opacity-80">{schemeForm.templateKey.replace(/_/g, ' ')}</span>
                </div>
                <div>
                  <h4 className="text-lg font-black leading-snug">{schemeForm.titleHi || schemeForm.titleEn || 'यहाँ स्कीम शीर्षक दिखेगा'}</h4>
                  {schemeForm.titleEn && <p className="text-xs opacity-85">{schemeForm.titleEn}</p>}
                </div>
                {schemeForm.promoOfferText && (
                  <div
                    className="inline-block px-3 py-1.5 rounded-lg text-xs font-black text-[#142B3B]"
                    style={{ backgroundColor: schemeForm.accentColor }}
                  >
                    {schemeForm.promoOfferText}
                  </div>
                )}
                <p className="text-xs opacity-90 leading-relaxed">
                  {schemeForm.descriptionHi || schemeForm.descriptionEn || 'स्कीम का विवरण यहाँ प्रदर्शित होगा।'}
                </p>
                <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[11px] font-mono">
                  <span>{schemeForm.minOrderQtyText || 'Standard Lot'}</span>
                  <span>Valid: {schemeForm.startDate} → {schemeForm.endDate}</span>
                </div>
              </div>
            </div>
          </div>

          {/* All Created Scheme Templates Table */}
          <div className="mi-card p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Scheme Template Library ({schemeTemplates.length})</h3>
              <span className="text-[11px] text-[var(--erp-muted)] font-mono">All Statuses</span>
            </div>
            <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl">
              <table className="mi-table w-full text-left text-xs">
                <thead>
                  <tr>
                    <th>Title &amp; Company</th>
                    <th>Template / Target</th>
                    <th>Promo Display</th>
                    <th>Dates</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {schemeTemplates.map((st) => (
                    <tr key={st.id} className="hover:bg-[var(--erp-surface-2)]/60">
                      <td>
                        <p className="font-bold text-[var(--erp-text)]">{st.titleEn}</p>
                        <p className="text-[11px] text-[var(--erp-muted)]">{st.brandOrCompany} · {st.titleHi}</p>
                      </td>
                      <td className="text-[var(--erp-muted)]">
                        <div>{st.templateKey.replace(/_/g, ' ')}</div>
                        <div className="text-[11px] font-mono">{st.targetMode}</div>
                      </td>
                      <td className="font-semibold text-[var(--erp-text)]">{st.promoOfferText || '—'}</td>
                      <td className="font-mono text-[11px] text-[var(--erp-muted)] tabular-nums">
                        {st.startDate} → {st.endDate}
                      </td>
                      <td>
                        <span className={`font-mono text-[11px] ${statusTextClass(st.status)}`}>{st.status}</span>
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {dp.editSchemeTemplates && (
                            <button
                              type="button"
                              onClick={() => handleLoadSchemeToEdit(st)}
                              className="mi-btn-outline px-2 py-1 inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" /> Edit
                            </button>
                          )}
                          {(st.status === 'DRAFT' || st.status === 'REJECTED') && dp.submitSchemesForApproval && (
                            <button
                              type="button"
                              onClick={() => submitSchemeTemplate(st.id)}
                              className="mi-btn-secondary px-2 py-1"
                            >
                              Submit
                            </button>
                          )}
                          {isAdmin && st.status === 'PENDING_APPROVAL' && (
                            <button
                              type="button"
                              onClick={() => reviewSchemeTemplate(st.id, { action: 'PUBLISH' })}
                              className="mi-btn-primary px-2 py-1"
                            >
                              Publish
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {schemeTemplates.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[var(--erp-muted)]">
                        No scheme templates found. Create one above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 5. DM_PROMOS ==================== */}
      {activeMenuKey === 'DM_PROMOS' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 text-xs">
          <div className="xl:col-span-6 mi-card p-4 space-y-3">
            <h3 className="text-sm font-bold text-[var(--erp-text)] border-b border-[var(--erp-border)] pb-2">
              Promotional Notice &amp; Popup Composer
            </h3>
            {!dp.createPromoContent ? (
              <p className="text-amber-600 dark:text-amber-400 font-semibold py-6 text-center">Create Promo Content permission is disabled.</p>
            ) : (
              <>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Notice Title *</label>
                  <input
                    type="text"
                    value={promoForm.title}
                    onChange={(e) => setPromoForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Festive Dispatch & Special Bonus Week"
                    className="mi-input w-full"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-muted)] mb-1">Promotional Message *</label>
                  <textarea
                    rows={3}
                    value={promoForm.message}
                    onChange={(e) => setPromoForm((p) => ({ ...p, message: e.target.value }))}
                    className="mi-input w-full"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Priority</label>
                    <select
                      value={promoForm.priority}
                      onChange={(e) => setPromoForm((p) => ({ ...p, priority: e.target.value as NonNullable<TargetedAnnouncement['priority']> }))}
                      className="mi-input w-full"
                    >
                      <option value="INFO">Info</option>
                      <option value="IMPORTANT">Important</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Audience</label>
                    <select
                      value={promoForm.audience}
                      onChange={(e) => setPromoForm((p) => ({ ...p, audience: e.target.value as AnnouncementAudience }))}
                      className="mi-input w-full"
                    >
                      <option value="ALL_SHOPKEEPERS">All Shopkeepers</option>
                      <option value="SELECTED_SHOPKEEPERS">Selected Shopkeepers</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Start</label>
                    <input
                      type="date"
                      value={promoForm.startDate}
                      onChange={(e) => setPromoForm((p) => ({ ...p, startDate: e.target.value }))}
                      className="mi-input w-full font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--erp-muted)] mb-1">Expiry</label>
                    <input
                      type="date"
                      value={promoForm.expiryDate}
                      onChange={(e) => setPromoForm((p) => ({ ...p, expiryDate: e.target.value }))}
                      className="mi-input w-full font-mono"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-[var(--erp-text)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={promoForm.popupEnabled}
                      onChange={(e) => setPromoForm((p) => ({ ...p, popupEnabled: e.target.checked }))}
                    />
                    Highlight as Login Popup Banner
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleSavePromo(false)}
                      className="mi-btn-secondary px-3.5 py-2 whitespace-nowrap shrink-0"
                    >
                      Submit for Admin Approval
                    </button>
                    {dp.publishContent && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSavePromo(true)}
                        className="mi-btn-primary px-3.5 py-2 whitespace-nowrap shrink-0"
                      >
                        Publish Now
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="xl:col-span-6 mi-card p-4 space-y-3">
            <h3 className="text-sm font-bold text-[var(--erp-text)] border-b border-[var(--erp-border)] pb-2">
              Promotional Notices &amp; Approval Status ({targetedAnnouncements.length})
            </h3>
            <div className="divide-y divide-[var(--erp-border)] max-h-96 overflow-y-auto">
              {targetedAnnouncements.map((ann) => (
                <div key={ann.id} className="py-2.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[var(--erp-text)]">{ann.title}</span>
                    <span className={`font-mono text-[11px] ${statusTextClass(ann.approvalStatus || 'PUBLISHED')}`}>
                      {ann.approvalStatus || 'PUBLISHED'}
                    </span>
                  </div>
                  <p className="text-[var(--erp-muted)]">{ann.message}</p>
                  <p className="text-[11px] font-mono text-[var(--erp-muted)]">
                    {ann.audience} · {ann.startDate || '-'} → {ann.expiryDate || '-'}
                  </p>
                </div>
              ))}
              {targetedAnnouncements.length === 0 && (
                <p className="py-8 text-center text-[var(--erp-muted)]">No promotional notices created yet.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 6. DM_ANALYTICS ==================== */}
      {activeMenuKey === 'DM_ANALYTICS' && (
        <div className="mi-card p-4 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-[var(--erp-border)] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[var(--erp-text)]">Scheme &amp; Banner Engagement Analytics</h3>
              <p className="text-[11px] text-[var(--erp-muted)]">Live shopkeeper impression (seen), detail open (read), and CTA click counters</p>
            </div>
            <div className="flex items-center gap-4 font-mono tabular-nums">
              <span>Seen: <strong>{counts.totalSeen}</strong></span>
              <span>Read: <strong>{counts.totalRead}</strong></span>
              <span>Clicks: <strong className="text-[#13A89E]">{counts.totalClick}</strong></span>
            </div>
          </div>

          {!dp.viewContentAnalytics ? (
            <p className="text-amber-600 dark:text-amber-400 font-semibold py-8 text-center">View Content Analytics permission is disabled by Admin.</p>
          ) : (
            <div className="erp-table-wrap border border-[var(--erp-border)] rounded-xl">
              <table className="mi-table w-full text-left">
                <thead>
                  <tr>
                    <th>Scheme Title</th>
                    <th>Brand</th>
                    <th>Status</th>
                    <th className="text-right">Seen</th>
                    <th className="text-right">Read</th>
                    <th className="text-right">Clicks</th>
                    <th className="text-right">CTR %</th>
                  </tr>
                </thead>
                <tbody>
                  {schemeTemplates.map((st) => {
                    const seen = st.seenCount || 0;
                    const read = st.readCount || 0;
                    const click = st.clickCount || 0;
                    const ctr = seen > 0 ? ((click / seen) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={st.id} className="hover:bg-[var(--erp-surface-2)]/60">
                        <td className="font-bold text-[var(--erp-text)]">{st.titleEn}</td>
                        <td className="text-[var(--erp-muted)]">{st.brandOrCompany}</td>
                        <td className="font-mono text-[11px]">{st.status}</td>
                        <td className="text-right font-mono tabular-nums">{seen}</td>
                        <td className="text-right font-mono tabular-nums">{read}</td>
                        <td className="text-right font-mono font-bold text-[#13A89E] tabular-nums">{click}</td>
                        <td className="text-right font-mono tabular-nums">{ctr}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================== 7. DM_TEAM_CHAT ==================== */}
      {activeMenuKey === 'DM_TEAM_CHAT' && <TeamChatModule />}
      </div>

      <ImageUploadCropModal
        isOpen={Boolean(studioCropTarget)}
        onClose={() => setStudioCropTarget(null)}
        category="CMS_BANNER"
        title={
          studioCropTarget === 'logoUrl'
            ? 'Upload & Crop Brand Logo'
            : studioCropTarget === 'heroBannerUrl'
            ? 'Upload & Crop Hero Banner'
            : 'Upload & Crop Website Banner'
        }
        defaultAspect={studioCropTarget === 'logoUrl' ? '1:1' : '16:9'}
        initialImageUrl={
          studioCropTarget === 'logoUrl'
            ? studioDraft.logoUrl
            : studioCropTarget === 'heroBannerUrl'
            ? studioDraft.heroBannerUrl
            : newBanner.imageUrl
        }
        onUploaded={(url) => {
          if (studioCropTarget === 'logoUrl') setStudioDraft((p) => ({ ...p, logoUrl: url }));
          else if (studioCropTarget === 'heroBannerUrl') setStudioDraft((p) => ({ ...p, heroBannerUrl: url }));
          else if (studioCropTarget === 'newBanner') setNewBanner((p) => ({ ...p, imageUrl: url }));
          setStudioCropTarget(null);
        }}
      />
    </RoleSidebarLayout>
  );
};

const DesignContactAndNoticeEditor: React.FC<{ onNotify: (msg: string) => void }> = ({ onNotify }) => {
  const { contactSettings, contactSettingsHistory, updateContactSettings } = useApp();
  const [draft, setDraft] = useState<ContactSettings>(contactSettings);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDraft(contactSettings);
  }, [contactSettings]);

  const trackedKeys: Array<keyof ContactSettings> = [
    'companyPhone',
    'whatsappNumber',
    'callButtonNumber',
    'whatsappButtonNumber',
    'orderBookingHelpPhone',
    'paymentSupportPhone',
    'email',
    'businessHours',
    'officeAddress',
    'supportHoursNote',
    'importantNoticeText',
    'paymentInstructions',
    'deliveryInstructions',
  ];
  const diffs = trackedKeys.filter((k) => String(contactSettings[k] ?? '') !== String(draft[k] ?? ''));

  return (
    <div className="mi-card p-5 space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--erp-text)]">Contact Us, Support Hours, Instructions &amp; Notice Manager</h3>
          <p className="text-[11px] text-[var(--erp-muted)]">
            Status: <strong className="text-[var(--erp-text)]">{contactSettings.status || 'PUBLISHED'}</strong> · Shopkeeper Portal व Public Website के लिए Live Preview &amp; Diff सहित पब्लिश करें।
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const res = await updateContactSettings({ ...draft, action: 'SAVE_DRAFT' });
              setBusy(false);
              if (res.success) onNotify('Contact settings draft saved.');
            }}
            className="mi-btn-outline px-3 py-1.5 font-bold"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setPreviewOpen((p) => !p)}
            className="mi-btn-primary px-3.5 py-1.5 font-bold inline-flex items-center gap-1"
          >
            <Eye className="w-3.5 h-3.5" /> Live Preview &amp; Publish
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Company Phone</label>
          <input type="text" value={draft.companyPhone} onChange={(e) => setDraft((p) => ({ ...p, companyPhone: e.target.value }))} className="mi-input w-full" />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">WhatsApp Number</label>
          <input type="text" value={draft.whatsappNumber} onChange={(e) => setDraft((p) => ({ ...p, whatsappNumber: e.target.value }))} className="mi-input w-full" />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Support Email</label>
          <input type="email" value={draft.email} onChange={(e) => setDraft((p) => ({ ...p, email: e.target.value }))} className="mi-input w-full" />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Business Hours</label>
          <input type="text" value={draft.businessHours} onChange={(e) => setDraft((p) => ({ ...p, businessHours: e.target.value }))} className="mi-input w-full" />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Support Hours Note</label>
          <input type="text" value={draft.supportHoursNote || ''} onChange={(e) => setDraft((p) => ({ ...p, supportHoursNote: e.target.value }))} className="mi-input w-full" />
        </div>
        <div>
          <label className="block font-semibold text-[var(--erp-muted)] mb-1">Office Address</label>
          <input type="text" value={draft.officeAddress} onChange={(e) => setDraft((p) => ({ ...p, officeAddress: e.target.value }))} className="mi-input w-full" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-semibold text-[var(--erp-muted)] mb-1">Important Notice (English)</label>
            <input type="text" value={draft.importantNoticeText || ''} onChange={(e) => setDraft((p) => ({ ...p, importantNoticeText: e.target.value }))} className="mi-input w-full" />
          </div>
          <div>
            <label className="block font-semibold text-[var(--erp-muted)] mb-1">Important Notice (Hindi)</label>
            <input type="text" value={draft.importantNoticeTextHi || ''} onChange={(e) => setDraft((p) => ({ ...p, importantNoticeTextHi: e.target.value }))} className="mi-input w-full" />
          </div>
          <div>
            <label className="block font-semibold text-[var(--erp-muted)] mb-1">Payment Instructions (English)</label>
            <textarea rows={2} value={draft.paymentInstructions || ''} onChange={(e) => setDraft((p) => ({ ...p, paymentInstructions: e.target.value }))} className="mi-input w-full" />
          </div>
          <div>
            <label className="block font-semibold text-[var(--erp-muted)] mb-1">Delivery Instructions (English)</label>
            <textarea rows={2} value={draft.deliveryInstructions || ''} onChange={(e) => setDraft((p) => ({ ...p, deliveryInstructions: e.target.value }))} className="mi-input w-full" />
          </div>
        </div>
      </div>

      {previewOpen && (
        <div className="p-4 rounded-2xl border-2 border-[#13A89E] bg-[var(--erp-surface-2)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-black text-[#13A89E]">Live Preview &amp; Field Diff Check</span>
            <button type="button" onClick={() => setPreviewOpen(false)} className="text-[var(--erp-muted)] font-bold cursor-pointer">Close</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1">
              <p className="font-bold text-[var(--erp-text)]">Preview Output</p>
              <p>Phone: {draft.companyPhone} · WhatsApp: {draft.whatsappNumber}</p>
              <p>Hours: {draft.businessHours} {draft.supportHoursNote ? `(${draft.supportHoursNote})` : ''}</p>
              <p>Address: {draft.officeAddress}</p>
              {draft.importantNoticeText && <p className="font-semibold text-amber-700 dark:text-amber-300">Notice: {draft.importantNoticeText}</p>}
            </div>
            <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1">
              <p className="font-bold text-[var(--erp-text)]">Changes vs Published ({diffs.length})</p>
              {diffs.length === 0 ? (
                <p className="text-[var(--erp-muted)]">No differences from currently published values.</p>
              ) : (
                diffs.map((k) => (
                  <div key={String(k)} className="font-mono text-[11px]">
                    <span className="font-bold text-[#13A89E]">{String(k)}:</span> {String(contactSettings[k] || '—')} → {String(draft[k] || '—')}
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setPreviewOpen(false)} className="mi-btn-outline px-3 py-1.5">Cancel</button>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const res = await updateContactSettings({ ...draft, action: 'PUBLISH' });
                setBusy(false);
                setPreviewOpen(false);
                if (res.success) onNotify('Contact Us & Shopkeeper info published live!');
              }}
              className="px-4 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer"
            >
              Confirm &amp; Publish Live
            </button>
          </div>
        </div>
      )}

      {contactSettingsHistory.length > 0 && (
        <div className="pt-3 border-t border-[var(--erp-border)] space-y-2">
          <div className="font-bold text-[var(--erp-text)]">Version History ({contactSettingsHistory.length})</div>
          <div className="space-y-1.5 max-h-44 overflow-y-auto">
            {contactSettingsHistory.map((ver) => (
              <div key={ver.id} className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold">{ver.versionLabel} · {ver.action}</div>
                  <div className="text-[11px] text-[var(--erp-muted)]">{new Date(ver.timestamp).toLocaleString('en-IN')} · {ver.actorName}</div>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    const res = await updateContactSettings({ action: 'RESTORE_VERSION', versionId: ver.id });
                    setBusy(false);
                    if (res.success) onNotify(`Restored contact version ${ver.versionLabel}.`);
                  }}
                  className="px-2.5 py-1 rounded bg-[#142B3B] dark:bg-[#13A89E] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" /> Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
