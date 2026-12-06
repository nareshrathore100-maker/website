import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  LayoutTemplate,
  MessageSquare,
  Monitor,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Phone,
  ShieldCheck,
  Camera,
  LayoutGrid,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CmsContentSnapshot, CmsCustomSection, CmsPolicyDocument, CmsPolicyKey, CmsTemplateId, ContactSettings } from '../../types';
import { ERP_VISUALS } from '../../utils/visualAssets';
import { AdminChangeConfirmModal } from './AdminChangeConfirmModal';
import { ImageUploadCropModal } from '../common/ImageUploadCropModal';
import { ProductDisplayPatternEditor } from '../common/ProductDisplayPatternEditor';
import { AdminCataloguePdfTab } from './AdminCataloguePdfTab';

const TEMPLATES: { id: CmsTemplateId; name: string; desc: string; badge: string; previewImg: string; primaryHex: string; accentHex: string }[] = [
  { id: 'FMCG_DISTRIBUTOR', name: 'FMCG Distributor', desc: 'मल्टी-ब्रांड थोक वितरण और ट्रेड ऑफर', badge: 'Default', previewImg: ERP_VISUALS.warehouseHero, primaryHex: '#1e3a8a', accentHex: '#d97706' },
  { id: 'WHOLESALE_PORTAL', name: 'Wholesale Portal', desc: 'B2B बल्क कैटलॉग व स्कीम हाइलाइट', badge: 'B2B', previewImg: ERP_VISUALS.factoryDispatch, primaryHex: '#0f172a', accentHex: '#2563eb' },
  { id: 'PAPER_CUP_MFG', name: 'Paper Cup Factory', desc: 'मोनिका पेपर कप मैन्युफैक्चरिंग फोकस', badge: 'Factory', previewImg: ERP_VISUALS.paperCups, primaryHex: '#065f46', accentHex: '#d97706' },
  { id: 'DISPOSABLE_TRADING', name: 'Disposable Trading', desc: 'डिस्पोजेबल कप, प्लेट और ग्लास रेंज', badge: 'Trade', previewImg: ERP_VISUALS.beveragesSnacks, primaryHex: '#4338ca', accentHex: '#0d9488' },
  { id: 'CORPORATE_BUSINESS', name: 'Corporate Clean', desc: 'स्लीक एंटरप्राइज़ कॉर्पोरेट लुक', badge: 'Pro', previewImg: ERP_VISUALS.warehouseHero, primaryHex: '#1e293b', accentHex: '#0284c7' },
  { id: 'MODERN_CATALOGUE', name: 'Modern Catalogue', desc: 'प्रोडक्ट-फर्स्ट विज़ुअल शोकेस', badge: 'Visual', previewImg: ERP_VISUALS.edibleOilGhee, primaryHex: '#7c2d12', accentHex: '#ea580c' },
];

export const AdminFrontPageCmsTab: React.FC = () => {
  const {
    cmsState,
    companySettings,
    customerEnquiries,
    products,
    contactSettings,
    contactSettingsHistory,
    cmsPolicyDocuments,
    saveCmsDraft,
    publishCms,
    restoreCmsVersion,
    updateCustomerEnquiry,
    updateContactSettings,
    updateCmsPolicy,
    restoreCmsPolicyVersion,
  } = useApp();

  const [draft, setDraft] = useState<CmsContentSnapshot>(
    cmsState?.draft || {
      templateId: 'FMCG_DISTRIBUTOR',
      primaryColor: '#1e3a8a',
      accentColor: '#d97706',
      fontFamily: 'PLUS_JAKARTA',
      frontPageHeadline: companySettings.frontPageHeadline || 'Monika Industries',
      frontPageSubheading: companySettings.frontPageSubheading || '',
      frontPageAnnouncement: companySettings.frontPageAnnouncement || '',
      showAnnouncementBanner: companySettings.showAnnouncementBanner !== false,
      announcementBadgeText: companySettings.announcementBadgeText || 'ऑफर',
      aboutTitle: 'हमारे बारे में (About Monika Industries)',
      aboutUsText: '',
      services: [],
      featuredBrands: [],
      whatsappNumber: companySettings.whatsappSupportNumber,
      enquiryEnabled: true,
      sections: [],
      customSections: [],
      contactPhone: companySettings.adminPhone,
      contactAddress: `${companySettings.address}, ${companySettings.cityStatePin}`,
      footerText: `${companySettings.companyName} · ${companySettings.cityStatePin}`,
      privacyPolicy: companySettings.privacyPolicy || '',
      termsAndConditions: companySettings.termsAndConditions || [],
      highlightCategory: companySettings.highlightCategory || 'EDIBLE_OIL',
      minOrderValue: companySettings.minOrderValue || 1000,
      banners: [],
      productDisplayOrder: [],
      seoTitle: 'Monika Industries ERP — Sojat City, Rajasthan',
      seoDescription: 'FMCG Distribution, Paper Cup Manufacturing & Wholesale Retailer ERP Portal.',
      galleryImages: [],
    }
  );

  const [activeTab, setActiveTab] = useState<
    'TEMPLATES' | 'CONTENT' | 'SECTIONS' | 'CUSTOM' | 'BANNERS' | 'SEO_GALLERY' | 'VERSIONS' | 'ENQUIRIES' | 'CONTACT_MANAGER' | 'POLICIES' | 'PATTERN' | 'CATALOGUE_PDF'
  >('TEMPLATES');
  const [previewMode, setPreviewMode] = useState<'DESKTOP' | 'MOBILE'>('DESKTOP');
  const [publishNote, setPublishNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cropTarget, setCropTarget] = useState<'logoUrl' | 'heroBannerUrl' | 'ogImageUrl' | 'newGallery' | 'newCustom' | null>(null);

  const [contactDraft, setContactDraft] = useState<ContactSettings>(contactSettings);
  const [contactPreviewOpen, setContactPreviewOpen] = useState(false);
  const [selectedPolicyKey, setSelectedPolicyKey] = useState<CmsPolicyKey>('PRIVACY_POLICY');
  const [policyDraft, setPolicyDraft] = useState<Partial<CmsPolicyDocument>>({});
  const [showPolicyPreview, setShowPolicyPreview] = useState(true);
  const [policyConfirmOpen, setPolicyConfirmOpen] = useState(false);

  // Add service / brand / custom section / gallery inputs
  const [newService, setNewService] = useState({ title: '', description: '', badge: '' });
  const [newBrand, setNewBrand] = useState({ name: '', tagline: '' });
  const [newGallery, setNewGallery] = useState({ title: '', imageUrl: '', category: 'Warehouse' });
  const [newCustom, setNewCustom] = useState<Omit<CmsCustomSection, 'id' | 'order'>>({
    title: '',
    subtitle: '',
    body: '',
    imageUrl: '',
    ctaText: '',
    visible: true,
  });

  useEffect(() => {
    if (cmsState?.draft) {
      setDraft(cmsState.draft);
    }
  }, [cmsState]);

  useEffect(() => {
    setContactDraft(contactSettings);
  }, [contactSettings]);

  useEffect(() => {
    const found = cmsPolicyDocuments.find((p) => p.key === selectedPolicyKey);
    if (found) {
      setPolicyDraft(found);
    } else {
      setPolicyDraft({
        key: selectedPolicyKey,
        title: selectedPolicyKey.replace(/_/g, ' '),
        titleHi: selectedPolicyKey.replace(/_/g, ' '),
        content: '',
        contentHi: '',
        versionNumber: 'v1.0',
        status: 'PUBLISHED',
        visibleOnWebsite: true,
        visibleInShopkeeperPortal: true,
      });
    }
  }, [selectedPolicyKey, cmsPolicyDocuments]);

  const notify = (msg: string) => {
    setErrorMsg(null);
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleFileUpload = (field: 'logoUrl' | 'heroBannerUrl', file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft((d) => ({ ...d, [field]: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDraft = async () => {
    setBusy(true);
    try {
      const res = await saveCmsDraft(draft);
      if (!res.success) {
        setErrorMsg(res.error || 'Failed to save draft');
        return;
      }
      notify('CMS ड्राफ्ट सुरक्षित सेव हो गया (अभी पब्लिश नहीं हुआ)।');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async () => {
    setBusy(true);
    try {
      const res = await publishCms(draft, publishNote.trim() || 'Published from CMS Studio');
      if (!res.success) {
        setErrorMsg(res.error || 'Publish failed');
        return;
      }
      setPublishNote('');
      notify('वेबसाइट CMS लाइव पब्लिश हो गया और पिछला वर्ज़न आर्काइव हो गया।');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async (versionId: string) => {
    setBusy(true);
    try {
      const res = await restoreCmsVersion(versionId);
      if (!res.success) {
        setErrorMsg(res.error || 'Restore failed');
        return;
      }
      notify('चयनित वर्ज़न सफलतापूर्वक लाइव रिस्टोर हो गया।');
    } finally {
      setBusy(false);
    }
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const list = [...(draft.sections || [])].sort((a, b) => a.order - b.order);
    const target = index + delta;
    if (target < 0 || target >= list.length) return;
    const temp = list[index];
    list[index] = list[target];
    list[target] = temp;
    setDraft((d) => ({
      ...d,
      sections: list.map((sec, i) => ({ ...sec, order: i + 1 })),
    }));
  };

  const newEnquiriesCount = customerEnquiries.filter((e) => e.status === 'NEW').length;

  return (
    <div className="space-y-4">
      {/* Website Status KPI Summary Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3">
          <p className="text-[11px] font-bold text-[var(--erp-muted)]">Website Status</p>
          <p className="text-base font-black text-emerald-600 mt-0.5">Live · Public</p>
        </div>
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3">
          <p className="text-[11px] font-bold text-[var(--erp-muted)]">Active Template</p>
          <p className="text-base font-black text-[var(--erp-text)] mt-0.5 truncate">{draft.templateId || 'FMCG_DISTRIBUTOR'}</p>
        </div>
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3">
          <p className="text-[11px] font-bold text-[var(--erp-muted)]">Banners &amp; Gallery</p>
          <p className="text-base font-black text-[var(--erp-text)] mt-0.5 tabular-nums">
            {(draft.galleryImages?.length || 0) + (draft.heroBannerUrl ? 1 : 0)} Images
          </p>
        </div>
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3">
          <p className="text-[11px] font-bold text-[var(--erp-muted)]">Catalogue Products</p>
          <p className="text-base font-black text-[var(--erp-text)] mt-0.5 tabular-nums">{products.length} Active SKUs</p>
        </div>
        <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-3">
          <p className="text-[11px] font-bold text-[var(--erp-muted)]">Trade Enquiries</p>
          <p className="text-base font-black text-[var(--erp-primary)] mt-0.5 tabular-nums">
            {newEnquiriesCount} New / {customerEnquiries.length} Total
          </p>
        </div>
      </div>

      {/* Studio Top Bar */}
      <div className="bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[var(--erp-text)] flex items-center gap-2">
            <Globe className="w-5 h-5 text-[var(--erp-primary)]" />
            वेबसाइट CMS स्टूडियो, 6 टेम्पलेट्स व लीड्स (Front Page Control)
          </h2>
          <p className="text-xs text-[var(--erp-muted)]">
            Last Published: {cmsState?.lastPublishedAt ? new Date(cmsState.lastPublishedAt).toLocaleString('en-IN') : 'Initial'} · Template:{' '}
            <strong>{draft.templateId || 'FMCG_DISTRIBUTOR'}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            placeholder="Publish वर्ज़न नोट (वैकल्पिक)"
            value={publishNote}
            onChange={(e) => setPublishNote(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] w-48"
          />
          <button
            onClick={handleSaveDraft}
            disabled={busy}
            className="px-3.5 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-text)] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" /> Save Draft
          </button>
          <button
            onClick={handlePublish}
            disabled={busy}
            className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" /> Publish Live
          </button>
        </div>
      </div>

      {/* Studio Navigation */}
      <div className="flex flex-wrap gap-2 text-xs">
        {[
          { key: 'TEMPLATES', label: '1. टेम्पलेट, रंग व लोगो', icon: LayoutTemplate },
          { key: 'CONTENT', label: '2. हीरो, About, सर्विसेज व ब्रांड्स', icon: Sparkles },
          { key: 'SECTIONS', label: '3. सेक्शन क्रम व ऑन/ऑफ', icon: FileText },
          { key: 'CUSTOM', label: '4. कस्टम सेक्शन्स', icon: Plus },
          { key: 'BANNERS', label: '5. संपर्क, बैनर व शर्तें', icon: Building2 },
          { key: 'SEO_GALLERY', label: '6. SEO व इमेज गैलरी', icon: ImageIcon },
          { key: 'VERSIONS', label: `7. वर्ज़न इतिहास (${cmsState?.publishedHistory?.length || 0})`, icon: History },
          { key: 'ENQUIRIES', label: `8. ग्राहक पूछताछ (${newEnquiriesCount} New)`, icon: MessageSquare },
          { key: 'CONTACT_MANAGER', label: `9. Contact Us Manager (${contactSettings.status || 'PUBLISHED'})`, icon: Phone },
          { key: 'POLICIES', label: `10. CMS Policies (${cmsPolicyDocuments.length})`, icon: ShieldCheck },
          { key: 'PATTERN', label: '11. Product Display Pattern', icon: LayoutGrid },
          { key: 'CATALOGUE_PDF', label: '12. Catalogue PDFs', icon: FileText },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              onClick={() => setActiveTab(t.key as typeof activeTab)}
              className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                activeTab === t.key
                  ? 'bg-[var(--erp-primary)] text-white'
                  : 'bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 rounded-lg px-4 py-2 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 rounded-lg px-4 py-2 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT EDITOR (7 cols) */}
        <div className="lg:col-span-7 bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-xl p-5 space-y-4 text-xs">
          {/* 1. TEMPLATES, COLORS & LOGO */}
          {activeTab === 'TEMPLATES' && (
            <div className="space-y-4">
              <div className="font-bold text-sm text-[var(--erp-text)]">6 वेबसाइट टेम्पलेट चुनें</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {TEMPLATES.map((tpl) => {
                  const selected = (draft.templateId || 'FMCG_DISTRIBUTOR') === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          templateId: tpl.id,
                          primaryColor: tpl.primaryHex,
                          accentColor: tpl.accentHex,
                        }))
                      }
                      className={`text-left p-3 rounded-xl border transition-all cursor-pointer overflow-hidden space-y-2 ${
                        selected
                          ? 'border-[var(--erp-primary)] ring-2 ring-[var(--erp-primary)]/20 bg-[var(--erp-surface-2)]'
                          : 'border-[var(--erp-border)] hover:border-[var(--erp-primary)]/50'
                      }`}
                    >
                      <div className="relative h-20 rounded-lg overflow-hidden border border-[var(--erp-border)]">
                        <img src={tpl.previewImg} alt={tpl.name} className="w-full h-full object-cover" />
                        <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 bg-slate-950/75 px-1.5 py-0.5 rounded">
                          <span className="w-2.5 h-2.5 rounded-full border border-white/40" style={{ backgroundColor: tpl.primaryHex }} />
                          <span className="w-2.5 h-2.5 rounded-full border border-white/40" style={{ backgroundColor: tpl.accentHex }} />
                        </div>
                      </div>
                      <div>
                        <div className="flex justify-between font-bold text-[var(--erp-text)]">
                          <span>{tpl.name}</span>
                          <span className="text-[10px] text-[var(--erp-primary)]">{tpl.badge}</span>
                        </div>
                        <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">{tpl.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[var(--erp-border)] pt-3">
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">Primary Color</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      value={draft.primaryColor || '#1e3a8a'}
                      onChange={(e) => setDraft((d) => ({ ...d, primaryColor: e.target.value }))}
                      className="w-9 h-8 rounded border border-[var(--erp-border)]"
                    />
                    <input
                      type="text"
                      value={draft.primaryColor || '#1e3a8a'}
                      onChange={(e) => setDraft((d) => ({ ...d, primaryColor: e.target.value }))}
                      className="flex-1 px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">Accent Color</label>
                  <div className="flex gap-2 items-center">
                    <input
                      type="color"
                      value={draft.accentColor || '#d97706'}
                      onChange={(e) => setDraft((d) => ({ ...d, accentColor: e.target.value }))}
                      className="w-9 h-8 rounded border border-[var(--erp-border)]"
                    />
                    <input
                      type="text"
                      value={draft.accentColor || '#d97706'}
                      onChange={(e) => setDraft((d) => ({ ...d, accentColor: e.target.value }))}
                      className="flex-1 px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">Font Family</label>
                  <select
                    value={draft.fontFamily || 'PLUS_JAKARTA'}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, fontFamily: e.target.value as CmsContentSnapshot['fontFamily'] }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  >
                    <option value="PLUS_JAKARTA">Plus Jakarta Sans</option>
                    <option value="INTER">Inter</option>
                    <option value="POPPINS">Poppins</option>
                    <option value="ROBOTO">Roboto</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[var(--erp-border)] pt-3">
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">Brand Logo URL / अपलोड (Crop)</label>
                  <div className="flex gap-1.5 mb-1.5">
                    <input
                      type="text"
                      placeholder="https://... या अपलोड करें"
                      value={draft.logoUrl || ''}
                      onChange={(e) => setDraft((d) => ({ ...d, logoUrl: e.target.value }))}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                    />
                    <button
                      type="button"
                      onClick={() => setCropTarget('logoUrl')}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Crop
                    </button>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload('logoUrl', e.target.files?.[0])}
                    className="text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[var(--erp-text)] mb-1">Hero Banner Image URL / अपलोड (Crop)</label>
                  <div className="flex gap-1.5 mb-1.5">
                    <input
                      type="text"
                      placeholder="https://... या बैनर इमेज अपलोड करें"
                      value={draft.heroBannerUrl || ''}
                      onChange={(e) => setDraft((d) => ({ ...d, heroBannerUrl: e.target.value }))}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                    />
                    <button
                      type="button"
                      onClick={() => setCropTarget('heroBannerUrl')}
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Crop
                    </button>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileUpload('heroBannerUrl', e.target.files?.[0])}
                    className="text-[11px]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 2. HERO, ABOUT, SERVICES & BRANDS */}
          {activeTab === 'CONTENT' && (
            <div className="space-y-4">
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Main Hero Headline</label>
                <input
                  type="text"
                  value={draft.frontPageHeadline}
                  onChange={(e) => setDraft((d) => ({ ...d, frontPageHeadline: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                />
              </div>
              <div>
                <label className="block font-semibold text-[var(--erp-text)] mb-1">Hero Subheading</label>
                <textarea
                  rows={2}
                  value={draft.frontPageSubheading}
                  onChange={(e) => setDraft((d) => ({ ...d, frontPageSubheading: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <div className="sm:col-span-3 flex items-center justify-between">
                  <span className="font-bold text-[var(--erp-text)]">Top Announcement Ticker</span>
                  <input
                    type="checkbox"
                    checked={draft.showAnnouncementBanner}
                    onChange={(e) => setDraft((d) => ({ ...d, showAnnouncementBanner: e.target.checked }))}
                  />
                </div>
                <input
                  type="text"
                  placeholder="Badge"
                  value={draft.announcementBadgeText}
                  onChange={(e) => setDraft((d) => ({ ...d, announcementBadgeText: e.target.value }))}
                  className="px-2.5 py-1.5 rounded border border-amber-300 bg-[var(--erp-surface)]"
                />
                <input
                  type="text"
                  placeholder="Announcement text"
                  value={draft.frontPageAnnouncement}
                  onChange={(e) => setDraft((d) => ({ ...d, frontPageAnnouncement: e.target.value }))}
                  className="sm:col-span-2 px-2.5 py-1.5 rounded border border-amber-300 bg-[var(--erp-surface)]"
                />
              </div>

              <div className="border-t border-[var(--erp-border)] pt-3 space-y-2">
                <label className="block font-semibold text-[var(--erp-text)]">About Section Title & Story</label>
                <input
                  type="text"
                  value={draft.aboutTitle || ''}
                  onChange={(e) => setDraft((d) => ({ ...d, aboutTitle: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <textarea
                  rows={3}
                  value={draft.aboutUsText || ''}
                  onChange={(e) => setDraft((d) => ({ ...d, aboutUsText: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
              </div>

              {/* Services CRUD */}
              <div className="border-t border-[var(--erp-border)] pt-3 space-y-2">
                <div className="font-bold text-[var(--erp-text)]">Services / Business Pillars ({draft.services?.length || 0})</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="Service Title"
                    value={newService.title}
                    onChange={(e) => setNewService((s) => ({ ...s, title: e.target.value }))}
                    className="px-2 py-1.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <input
                    type="text"
                    placeholder="Description"
                    value={newService.description}
                    onChange={(e) => setNewService((s) => ({ ...s, description: e.target.value }))}
                    className="sm:col-span-2 px-2 py-1.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newService.title.trim()) return;
                      setDraft((d) => ({
                        ...d,
                        services: [
                          ...(d.services || []),
                          { id: `srv-${Date.now()}`, ...newService, title: newService.title.trim() },
                        ],
                      }));
                      setNewService({ title: '', description: '', badge: '' });
                    }}
                    className="px-3 py-1.5 rounded bg-[var(--erp-primary)] text-white font-semibold"
                  >
                    + Add Service
                  </button>
                </div>
                <div className="space-y-1.5">
                  {(draft.services || []).map((srv) => (
                    <div key={srv.id} className="p-2 rounded-lg bg-[var(--erp-surface-2)] flex justify-between items-center gap-2">
                      <div>
                        <strong className="text-[var(--erp-text)]">{srv.title}</strong>
                        <div className="text-[11px] text-[var(--erp-muted)]">{srv.description}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({ ...d, services: (d.services || []).filter((x) => x.id !== srv.id) }))
                        }
                        className="text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Featured Brands CRUD */}
              <div className="border-t border-[var(--erp-border)] pt-3 space-y-2">
                <div className="font-bold text-[var(--erp-text)]">Featured Brands ({draft.featuredBrands?.length || 0})</div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    placeholder="Brand Name"
                    value={newBrand.name}
                    onChange={(e) => setNewBrand((b) => ({ ...b, name: e.target.value }))}
                    className="px-2.5 py-1.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <input
                    type="text"
                    placeholder="Tagline"
                    value={newBrand.tagline}
                    onChange={(e) => setNewBrand((b) => ({ ...b, tagline: e.target.value }))}
                    className="flex-1 px-2.5 py-1.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newBrand.name.trim()) return;
                      setDraft((d) => ({
                        ...d,
                        featuredBrands: [
                          ...(d.featuredBrands || []),
                          { id: `br-${Date.now()}`, name: newBrand.name.trim(), tagline: newBrand.tagline.trim() },
                        ],
                      }));
                      setNewBrand({ name: '', tagline: '' });
                    }}
                    className="px-3 py-1.5 rounded bg-[var(--erp-primary)] text-white font-semibold"
                  >
                    + Add Brand
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(draft.featuredBrands || []).map((b) => (
                    <div
                      key={b.id}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center gap-2"
                    >
                      <span>
                        <strong>{b.name}</strong> {b.tagline ? `· ${b.tagline}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((d) => ({
                            ...d,
                            featuredBrands: (d.featuredBrands || []).filter((x) => x.id !== b.id),
                          }))
                        }
                        className="text-rose-600"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 3. REORDERABLE SECTIONS & VISIBILITY */}
          {activeTab === 'SECTIONS' && (
            <div className="space-y-3">
              <div className="font-bold text-sm text-[var(--erp-text)]">सेक्शन क्रम व दृश्यता नियंत्रण (Reorder & Toggle)</div>
              <div className="space-y-2">
                {[...(draft.sections || [])]
                  .sort((a, b) => a.order - b.order)
                  .map((sec, idx, arr) => (
                    <div
                      key={sec.id}
                      className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="font-bold text-[var(--erp-text)]">
                          {idx + 1}. {sec.label}
                        </span>
                        <span className="ml-2 text-[11px] font-mono text-[var(--erp-muted)]">({sec.key})</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveSection(idx, -1)}
                          disabled={idx === 0}
                          className="p-1.5 rounded border border-[var(--erp-border)] disabled:opacity-40"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(idx, 1)}
                          disabled={idx === arr.length - 1}
                          className="p-1.5 rounded border border-[var(--erp-border)] disabled:opacity-40"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              sections: (d.sections || []).map((s) =>
                                s.id === sec.id ? { ...s, visible: !s.visible } : s
                              ),
                            }))
                          }
                          className={`px-2.5 py-1 rounded font-semibold inline-flex items-center gap-1 ${
                            sec.visible ? 'bg-emerald-600 text-white' : 'bg-slate-400 text-white'
                          }`}
                        >
                          {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                          {sec.visible ? 'Visible' : 'Hidden'}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 4. CUSTOM SECTIONS CRUD */}
          {activeTab === 'CUSTOM' && (
            <div className="space-y-4">
              <div className="font-bold text-sm text-[var(--erp-text)]">नया कस्टम वेब सेक्शन जोड़ें</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Section Title *"
                  value={newCustom.title}
                  onChange={(e) => setNewCustom((c) => ({ ...c, title: e.target.value }))}
                  className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <input
                  type="text"
                  placeholder="Subtitle (Optional)"
                  value={newCustom.subtitle || ''}
                  onChange={(e) => setNewCustom((c) => ({ ...c, subtitle: e.target.value }))}
                  className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <textarea
                  rows={2}
                  placeholder="Body Content *"
                  value={newCustom.body}
                  onChange={(e) => setNewCustom((c) => ({ ...c, body: e.target.value }))}
                  className="sm:col-span-2 px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <input
                  type="text"
                  placeholder="CTA Button Label (Optional)"
                  value={newCustom.ctaText || ''}
                  onChange={(e) => setNewCustom((c) => ({ ...c, ctaText: e.target.value }))}
                  className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newCustom.title.trim() || !newCustom.body.trim()) return;
                    setDraft((d) => ({
                      ...d,
                      customSections: [
                        ...(d.customSections || []),
                        {
                          id: `csec-${Date.now()}`,
                          ...newCustom,
                          title: newCustom.title.trim(),
                          body: newCustom.body.trim(),
                          order: (d.customSections?.length || 0) + 1,
                        },
                      ],
                    }));
                    setNewCustom({ title: '', subtitle: '', body: '', imageUrl: '', ctaText: '', visible: true });
                  }}
                  className="px-4 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold"
                >
                  + Add Custom Section
                </button>
              </div>
              <div className="space-y-2 border-t border-[var(--erp-border)] pt-3">
                {(draft.customSections || []).map((cs) => (
                  <div key={cs.id} className="p-3 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex justify-between gap-2">
                    <div>
                      <div className="font-bold text-[var(--erp-text)]">{cs.title}</div>
                      <div className="text-[11px] text-[var(--erp-muted)]">{cs.body}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((d) => ({
                          ...d,
                          customSections: (d.customSections || []).filter((x) => x.id !== cs.id),
                        }))
                      }
                      className="text-rose-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. CONTACTS, BANNERS & ENQUIRY SETTINGS */}
          {activeTab === 'BANNERS' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">WhatsApp Quick Connect Number</label>
                  <input
                    type="text"
                    value={draft.whatsappNumber || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, whatsappNumber: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={draft.contactPhone || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, contactPhone: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Contact Address</label>
                  <input
                    type="text"
                    value={draft.contactAddress || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, contactAddress: e.target.value }))}
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-2">
                  <input
                    id="enquiryToggleChk"
                    type="checkbox"
                    checked={draft.enquiryEnabled !== false}
                    onChange={(e) => setDraft((d) => ({ ...d, enquiryEnabled: e.target.checked }))}
                  />
                  <label htmlFor="enquiryToggleChk" className="font-semibold">
                    Public Website पर "Trade Enquiry / डीलरशिप पूछताछ" फॉर्म चालू रखें
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 6. SEO & IMAGE GALLERY */}
          {activeTab === 'SEO_GALLERY' && (
            <div className="space-y-4">
              <div className="font-bold text-sm text-[var(--erp-text)]">SEO मेटाडेटा व वेबसाइट इमेज गैलरी (SEO &amp; Visual Gallery)</div>
              <div className="space-y-3">
                <div>
                  <label className="block font-semibold mb-1">SEO Page Title (&lt;title&gt;)</label>
                  <input
                    type="text"
                    value={draft.seoTitle || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, seoTitle: e.target.value }))}
                    placeholder="Monika Industries — Sojat City, Rajasthan"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SEO Meta Description</label>
                  <textarea
                    rows={2}
                    value={draft.seoDescription || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, seoDescription: e.target.value }))}
                    placeholder="FMCG Distribution, Paper Cup Manufacturing & Wholesale B2B Ordering..."
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">OpenGraph Share Image URL (OG Image)</label>
                  <input
                    type="text"
                    value={draft.ogImageUrl || ''}
                    onChange={(e) => setDraft((d) => ({ ...d, ogImageUrl: e.target.value }))}
                    placeholder="https://... or choose studio image below"
                    className="w-full px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
              </div>

              <div className="border-t border-[var(--erp-border)] pt-3 space-y-2.5">
                <div className="font-bold text-[var(--erp-text)]">Quick Studio Assets (1-Click Set Hero / Gallery)</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {[
                    { title: 'Sojat Warehouse Facility', url: ERP_VISUALS.warehouseHero, category: 'Warehouse' },
                    { title: 'Paper Cup Manufacturing', url: ERP_VISUALS.paperCups, category: 'Factory' },
                    { title: 'Edible Oil & Ghee Range', url: ERP_VISUALS.edibleOilGhee, category: 'FMCG' },
                    { title: 'Beverages & Snacks', url: ERP_VISUALS.beveragesSnacks, category: 'Distribution' },
                    { title: 'Wholesale Dispatch Fleet', url: ERP_VISUALS.factoryDispatch, category: 'Logistics' },
                  ].map((asset) => (
                    <div key={asset.title} className="p-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-1.5">
                      <img src={asset.url} alt={asset.title} className="w-full h-16 object-cover rounded-lg" />
                      <div className="text-[10px] font-bold truncate">{asset.title}</div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => setDraft((d) => ({ ...d, heroBannerUrl: asset.url, ogImageUrl: asset.url }))}
                          className="flex-1 py-1 rounded bg-[var(--erp-primary)] text-white text-[10px] font-bold cursor-pointer"
                        >
                          Use Hero
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              galleryImages: [
                                ...(d.galleryImages || []),
                                { id: `gal-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, title: asset.title, imageUrl: asset.url, category: asset.category },
                              ],
                            }))
                          }
                          className="px-2 py-1 rounded border border-[var(--erp-border)] text-[10px] font-bold cursor-pointer"
                        >
                          +Gallery
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border-t border-[var(--erp-border)] pt-3 space-y-2.5">
                <div className="font-bold text-[var(--erp-text)]">Website Gallery Images ({draft.galleryImages?.length || 0})</div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    type="text"
                    placeholder="Photo Title *"
                    value={newGallery.title}
                    onChange={(e) => setNewGallery((g) => ({ ...g, title: e.target.value }))}
                    className="px-2.5 py-1.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                  <div className="sm:col-span-2 flex gap-1.5">
                    <input
                      type="text"
                      placeholder="Image URL or upload *"
                      value={newGallery.imageUrl}
                      onChange={(e) => setNewGallery((g) => ({ ...g, imageUrl: e.target.value }))}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                    />
                    <button
                      type="button"
                      onClick={() => setCropTarget('newGallery')}
                      className="px-2.5 py-1.5 rounded border border-[var(--erp-border)] bg-[var(--erp-surface)] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" /> Crop
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newGallery.title.trim() || !newGallery.imageUrl.trim()) return;
                      setDraft((d) => ({
                        ...d,
                        galleryImages: [
                          ...(d.galleryImages || []),
                          { id: `gal-${Date.now()}`, title: newGallery.title.trim(), imageUrl: newGallery.imageUrl.trim(), category: newGallery.category },
                        ],
                      }));
                      setNewGallery({ title: '', imageUrl: '', category: 'Warehouse' });
                    }}
                    className="px-3 py-1.5 rounded bg-[var(--erp-primary)] text-white font-semibold cursor-pointer"
                  >
                    + Add Photo
                  </button>
                </div>
                {(draft.galleryImages || []).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {(draft.galleryImages || []).map((img) => (
                      <div key={img.id} className="p-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <img src={img.imageUrl} alt={img.title} className="w-8 h-8 rounded object-cover shrink-0" />
                          <span className="text-[11px] font-bold truncate">{img.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((d) => ({
                              ...d,
                              galleryImages: (d.galleryImages || []).filter((x) => x.id !== img.id),
                            }))
                          }
                          className="text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. PUBLISHED VERSION HISTORY */}
          {activeTab === 'VERSIONS' && (
            <div className="space-y-2.5">
              <div className="font-bold text-sm text-[var(--erp-text)]">पब्लिश्ड वर्ज़न इतिहास व 1-क्लिक रिस्टोर</div>
              {!(cmsState?.publishedHistory && cmsState.publishedHistory.length) ? (
                <p className="text-[var(--erp-muted)] py-4">अभी कोई पिछला वर्ज़न आर्काइव नहीं है। नया Publish करते ही इतिहास बन जाएगा।</p>
              ) : (
                cmsState.publishedHistory.map((ver) => (
                  <div
                    key={ver.versionId}
                    className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-[var(--erp-text)]">
                        {ver.note || 'Published Snapshot'} · {ver.snapshot.templateId || 'FMCG_DISTRIBUTOR'}
                      </div>
                      <div className="text-[11px] text-[var(--erp-muted)]">
                        {new Date(ver.publishedAt).toLocaleString('en-IN')} · By {ver.publishedBy}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRestore(ver.versionId)}
                      disabled={busy}
                      className="px-3 py-1.5 rounded-lg bg-[var(--erp-primary)] text-white font-semibold inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Restore
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 7. CUSTOMER ENQUIRIES INBOX */}
          {activeTab === 'ENQUIRIES' && (
            <div className="space-y-2.5">
              <div className="font-bold text-sm text-[var(--erp-text)]">पब्लिक वेबसाइट से आई ग्राहक पूछताछ (Enquiries)</div>
              {customerEnquiries.length === 0 ? (
                <p className="text-[var(--erp-muted)] py-4">अभी कोई ग्राहक पूछताछ प्राप्त नहीं हुई है।</p>
              ) : (
                customerEnquiries.map((enq) => (
                  <div key={enq.id} className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-[var(--erp-text)]">
                        {enq.name} {enq.shopName ? `(${enq.shopName})` : ''} · +91 {enq.phone}
                      </div>
                      <select
                        value={enq.status}
                        onChange={(e) =>
                          updateCustomerEnquiry(enq.id, {
                            status: e.target.value as 'NEW' | 'CONTACTED' | 'CONVERTED' | 'CLOSED',
                          })
                        }
                        className="px-2 py-1 rounded border border-[var(--erp-border)] bg-[var(--erp-surface)] font-bold text-[11px]"
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="CONVERTED">CONVERTED</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>
                    </div>
                    <p className="text-[var(--erp-text)]">{enq.message}</p>
                    <div className="text-[11px] text-[var(--erp-muted)]">
                      {enq.city || 'Rajasthan'} · {new Date(enq.createdAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 9. CONTACT US MANAGER (DRAFT / LIVE PREVIEW & DIFF / PUBLISH / UNPUBLISH / RESTORE) */}
          {activeTab === 'CONTACT_MANAGER' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="font-bold text-sm text-[var(--erp-text)]">Corporate Contact Us, Support Hours &amp; Shopkeeper Notice Manager</h4>
                  <p className="text-[11px] text-[var(--erp-muted)]">
                    Status: <strong className="text-[var(--erp-text)]">{contactSettings.status || 'PUBLISHED'}</strong> · Unpublish करने पर पब्लिक वेबसाइट और पोर्टल से संपर्क विवरण छिप जाता है।
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const res = await updateContactSettings({ ...contactDraft, action: 'SAVE_DRAFT' });
                      setBusy(false);
                      if (res.success) notify('Contact Us ड्राफ्ट सेव हो गया।');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold cursor-pointer"
                  >
                    Save Draft
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setContactPreviewOpen(true)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Live Preview &amp; Publish
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      const res = await updateContactSettings({ action: 'UNPUBLISH' });
                      setBusy(false);
                      if (res.success) notify('Contact Us अस्थायी रूप से Unpublish कर दिया गया।');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                  >
                    Unpublish
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Company Phone</label>
                  <input
                    type="text"
                    value={contactDraft.companyPhone}
                    onChange={(e) => setContactDraft((c) => ({ ...c, companyPhone: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Call Button Number</label>
                  <input
                    type="text"
                    value={contactDraft.callButtonNumber}
                    onChange={(e) => setContactDraft((c) => ({ ...c, callButtonNumber: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">WhatsApp Support</label>
                  <input
                    type="text"
                    value={contactDraft.whatsappNumber}
                    onChange={(e) => setContactDraft((c) => ({ ...c, whatsappNumber: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">WhatsApp Button Number</label>
                  <input
                    type="text"
                    value={contactDraft.whatsappButtonNumber}
                    onChange={(e) => setContactDraft((c) => ({ ...c, whatsappButtonNumber: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Order Helpdesk Phone</label>
                  <input
                    type="text"
                    value={contactDraft.orderBookingHelpPhone}
                    onChange={(e) => setContactDraft((c) => ({ ...c, orderBookingHelpPhone: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Support Phone</label>
                  <input
                    type="text"
                    value={contactDraft.paymentSupportPhone}
                    onChange={(e) => setContactDraft((c) => ({ ...c, paymentSupportPhone: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Support Email</label>
                  <input
                    type="email"
                    value={contactDraft.email}
                    onChange={(e) => setContactDraft((c) => ({ ...c, email: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Working Hours (English)</label>
                  <input
                    type="text"
                    value={contactDraft.businessHours}
                    onChange={(e) => setContactDraft((c) => ({ ...c, businessHours: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Working Hours (Hindi)</label>
                  <input
                    type="text"
                    value={contactDraft.businessHoursHi}
                    onChange={(e) => setContactDraft((c) => ({ ...c, businessHoursHi: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Support Hours Note</label>
                  <input
                    type="text"
                    value={contactDraft.supportHoursNote || ''}
                    onChange={(e) => setContactDraft((c) => ({ ...c, supportHoursNote: e.target.value }))}
                    placeholder="e.g. Same-day dispatch cut-off 4:00 PM"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Office Address (English)</label>
                  <input
                    type="text"
                    value={contactDraft.officeAddress}
                    onChange={(e) => setContactDraft((c) => ({ ...c, officeAddress: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Office Address (Hindi)</label>
                  <input
                    type="text"
                    value={contactDraft.officeAddressHi}
                    onChange={(e) => setContactDraft((c) => ({ ...c, officeAddressHi: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Important Notice (English)</label>
                  <input
                    type="text"
                    value={contactDraft.importantNoticeText || ''}
                    onChange={(e) => setContactDraft((c) => ({ ...c, importantNoticeText: e.target.value }))}
                    placeholder="Shown inside Shopkeeper Contact / Help Desk"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Important Notice (Hindi)</label>
                  <input
                    type="text"
                    value={contactDraft.importantNoticeTextHi || ''}
                    onChange={(e) => setContactDraft((c) => ({ ...c, importantNoticeTextHi: e.target.value }))}
                    placeholder="दुकानदार सहायता केंद्र में मुख्य सूचना"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Instructions (English)</label>
                  <textarea
                    rows={2}
                    value={contactDraft.paymentInstructions || ''}
                    onChange={(e) => setContactDraft((c) => ({ ...c, paymentInstructions: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Payment Instructions (Hindi)</label>
                  <textarea
                    rows={2}
                    value={contactDraft.paymentInstructionsHi || ''}
                    onChange={(e) => setContactDraft((c) => ({ ...c, paymentInstructionsHi: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Instructions (English)</label>
                  <textarea
                    rows={2}
                    value={contactDraft.deliveryInstructions || ''}
                    onChange={(e) => setContactDraft((c) => ({ ...c, deliveryInstructions: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Delivery Instructions (Hindi)</label>
                  <textarea
                    rows={2}
                    value={contactDraft.deliveryInstructionsHi || ''}
                    onChange={(e) => setContactDraft((c) => ({ ...c, deliveryInstructionsHi: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
              </div>

              {contactPreviewOpen && (
                <div className="p-4 rounded-2xl border-2 border-[#13A89E] bg-[var(--erp-surface-2)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--erp-border)] pb-2">
                    <span className="font-black text-sm text-[#13A89E]">Live Preview &amp; Diff Before Publishing Contact Settings</span>
                    <button type="button" onClick={() => setContactPreviewOpen(false)} className="text-xs font-bold text-[var(--erp-muted)] cursor-pointer">Close Preview</button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1">
                      <p className="font-bold text-[var(--erp-text)]">Shopkeeper Portal Card Preview</p>
                      <p>Phone: <strong>{contactDraft.companyPhone}</strong> · WhatsApp: <strong>{contactDraft.whatsappNumber}</strong></p>
                      <p>Hours: {contactDraft.businessHours} {contactDraft.supportHoursNote ? `(${contactDraft.supportHoursNote})` : ''}</p>
                      <p>Address: {contactDraft.officeAddress}</p>
                      {contactDraft.importantNoticeText && (
                        <p className="text-amber-700 dark:text-amber-300 font-semibold">Notice: {contactDraft.importantNoticeText}</p>
                      )}
                      {contactDraft.paymentInstructions && <p>Payment Note: {contactDraft.paymentInstructions}</p>}
                      {contactDraft.deliveryInstructions && <p>Delivery Note: {contactDraft.deliveryInstructions}</p>}
                    </div>
                    <div className="p-3 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1">
                      <p className="font-bold text-[var(--erp-text)]">Detected Field Changes vs Published</p>
                      {(() => {
                        const keys: Array<keyof ContactSettings> = [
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
                        const diffs = keys.filter((k) => String(contactSettings[k] ?? '') !== String(contactDraft[k] ?? ''));
                        if (diffs.length === 0) {
                          return <p className="text-[var(--erp-muted)]">No field differences detected (re-publish will sync current settings).</p>;
                        }
                        return diffs.map((k) => (
                          <div key={String(k)} className="text-[11px] font-mono">
                            <span className="font-bold text-[#13A89E]">{String(k)}:</span>{' '}
                            <span className="line-through text-rose-600">{String(contactSettings[k] || '—')}</span>{' '}
                            → <span className="text-emerald-600 font-bold">{String(contactDraft[k] || '—')}</span>
                          </div>
                        ));
                      })()}
                    </div>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button type="button" onClick={() => setContactPreviewOpen(false)} className="mi-btn-outline px-3 py-1.5 text-xs">Cancel</button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        const res = await updateContactSettings({ ...contactDraft, action: 'PUBLISH' });
                        setBusy(false);
                        setContactPreviewOpen(false);
                        if (res.success) notify('Contact Us लाइव पब्लिश हो गया और नया वर्ज़न सेव हो गया।');
                      }}
                      className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                    >
                      Confirm &amp; Publish Live
                    </button>
                  </div>
                </div>
              )}

              {contactSettingsHistory.length > 0 && (
                <div className="pt-3 border-t border-[var(--erp-border)] space-y-2">
                  <div className="font-bold text-[var(--erp-text)]">Contact Settings History ({contactSettingsHistory.length})</div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {contactSettingsHistory.map((ver) => (
                      <div key={ver.id} className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="font-bold text-[var(--erp-text)]">{ver.versionLabel} · {ver.action}</div>
                          <div className="text-[11px] text-[var(--erp-muted)]">
                            {new Date(ver.timestamp).toLocaleString('en-IN')} · {ver.actorName}
                          </div>
                          {Array.isArray(ver.diffSummary) && ver.diffSummary.length > 0 && (
                            <div className="text-[10px] font-mono text-[#0F8C84] dark:text-[#7EE6DE] space-y-0.5 pt-0.5">
                              {ver.diffSummary.slice(0, 4).map((d, idx) => (
                                <div key={`${ver.id}-diff-${idx}`} className="truncate">{d}</div>
                              ))}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            const res = await updateContactSettings({ action: 'RESTORE_VERSION', versionId: ver.id });
                            setBusy(false);
                            if (res.success) notify(`Contact version ${ver.versionLabel} रिस्टोर हो गया।`);
                          }}
                          className="px-2.5 py-1 rounded bg-[var(--erp-primary)] text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" /> Restore
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 10. CMS POLICY DOCUMENTS (5 CORE POLICIES + PREVIEW + VERSION HISTORY + RESTORE) */}
          {activeTab === 'POLICIES' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-sm text-[var(--erp-text)]">
                  5 Core Policy Documents (Website &amp; Shopkeeper Portal)
                </div>
                <button
                  type="button"
                  onClick={() => setShowPolicyPreview((p) => !p)}
                  className="px-3 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {showPolicyPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showPolicyPreview ? 'Hide Policy Preview' : 'Live Policy Preview'}</span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'PRIVACY_POLICY',
                    'RETURN_DAMAGE_POLICY',
                    'DELIVERY_POLICY',
                    'CREDIT_TERMS_DISPLAY',
                    'SHOPKEEPER_HELP_SUPPORT',
                  ] as CmsPolicyKey[]
                ).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setSelectedPolicyKey(k)}
                    className={`px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer ${
                      selectedPolicyKey === k
                        ? 'bg-[var(--erp-primary)] text-white border-transparent'
                        : 'bg-[var(--erp-surface-2)] border-[var(--erp-border)] text-[var(--erp-text)]'
                    }`}
                  >
                    {k.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block font-semibold mb-1">English Title</label>
                  <input
                    type="text"
                    value={policyDraft.title || ''}
                    onChange={(e) => setPolicyDraft((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Hindi Title</label>
                  <input
                    type="text"
                    value={policyDraft.titleHi || ''}
                    onChange={(e) => setPolicyDraft((p) => ({ ...p, titleHi: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">English Content</label>
                  <textarea
                    rows={3}
                    value={policyDraft.content || ''}
                    onChange={(e) => setPolicyDraft((p) => ({ ...p, content: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Hindi Content</label>
                  <textarea
                    rows={3}
                    value={policyDraft.contentHi || ''}
                    onChange={(e) => setPolicyDraft((p) => ({ ...p, contentHi: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]"
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={policyDraft.visibleOnWebsite !== false}
                      onChange={(e) => setPolicyDraft((p) => ({ ...p, visibleOnWebsite: e.target.checked }))}
                    />
                    Visible on Public Website
                  </label>
                  <label className="flex items-center gap-1.5 font-semibold">
                    <input
                      type="checkbox"
                      checked={policyDraft.visibleInShopkeeperPortal !== false}
                      onChange={(e) => setPolicyDraft((p) => ({ ...p, visibleInShopkeeperPortal: e.target.checked }))}
                    />
                    Visible in Shopkeeper Portal
                  </label>
                  <select
                    value={policyDraft.status || 'PUBLISHED'}
                    onChange={(e) =>
                      setPolicyDraft((p) => ({ ...p, status: e.target.value as CmsPolicyDocument['status'] }))
                    }
                    className="px-2.5 py-1 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)] font-bold"
                  >
                    <option value="PUBLISHED">PUBLISHED</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="UNPUBLISHED">UNPUBLISHED (Hidden)</option>
                  </select>
                </div>
              </div>

              {showPolicyPreview && (
                <div className="p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-[var(--erp-primary)]">
                      Live Policy Preview ({policyDraft.status || 'PUBLISHED'} · {policyDraft.versionNumber || 'v1.0'})
                    </span>
                    <span className="font-mono text-[var(--erp-muted)]">
                      Website: {policyDraft.visibleOnWebsite !== false ? 'ON' : 'OFF'} · Portal:{' '}
                      {policyDraft.visibleInShopkeeperPortal !== false ? 'ON' : 'OFF'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                      <div className="font-bold mb-1">{policyDraft.title || 'English Title'}</div>
                      <p className="text-[11px] text-[var(--erp-muted)] whitespace-pre-line">
                        {policyDraft.content || 'No English content yet.'}
                      </p>
                    </div>
                    <div className="p-3 rounded-lg bg-[var(--erp-surface)] border border-[var(--erp-border)]">
                      <div className="font-bold mb-1">{policyDraft.titleHi || 'हिंदी शीर्षक'}</div>
                      <p className="text-[11px] text-[var(--erp-muted)] whitespace-pre-line">
                        {policyDraft.contentHi || 'अभी हिंदी विवरण दर्ज नहीं है।'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPolicyConfirmOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[var(--erp-primary)] text-white font-bold cursor-pointer"
                >
                  Preview &amp; Update Policy
                </button>
              </div>

              {/* Policy Version History & 1-Click Restore */}
              {(() => {
                const currentDoc = cmsPolicyDocuments.find((p) => p.key === selectedPolicyKey);
                const hist = currentDoc?.versionHistory || [];
                return hist.length > 0 ? (
                  <div className="pt-3 border-t border-[var(--erp-border)] space-y-2">
                    <div className="font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5" />
                      <span>Policy Version History ({hist.length})</span>
                    </div>
                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      {hist.map((ver) => (
                        <div
                          key={ver.id}
                          className="p-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold truncate">
                              {ver.versionNumber} · {ver.status} · {ver.title}
                            </div>
                            <div className="text-[11px] text-[var(--erp-muted)] font-mono">
                              {new Date(ver.savedAt).toLocaleString('en-IN')} · By {ver.savedBy}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusy(true);
                              const res = await restoreCmsPolicyVersion(
                                selectedPolicyKey,
                                ver.id,
                                `Restored policy ${ver.versionNumber}`
                              );
                              setBusy(false);
                              if (res.success) notify(`${selectedPolicyKey.replace(/_/g, ' ')} ${ver.versionNumber} रिस्टोर हो गया।`);
                              else setErrorMsg(res.error || 'Restore failed');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-[var(--erp-primary)] text-white font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" /> Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null;
              })()}

              <AdminChangeConfirmModal
                isOpen={policyConfirmOpen}
                title={`Update CMS Policy: ${selectedPolicyKey.replace(/_/g, ' ')}`}
                subtitle="Type 2 Configuration Change — Previous snapshot is archived for version restore."
                diffs={(() => {
                  const prev = cmsPolicyDocuments.find((p) => p.key === selectedPolicyKey);
                  const out = [];
                  if ((prev?.status || 'PUBLISHED') !== (policyDraft.status || 'PUBLISHED')) {
                    out.push({
                      settingLabel: 'Publish Status',
                      previousValue: prev?.status || 'PUBLISHED',
                      newValue: policyDraft.status || 'PUBLISHED',
                    });
                  }
                  if (prev?.title !== policyDraft.title) {
                    out.push({
                      settingLabel: 'English Title',
                      previousValue: prev?.title || '—',
                      newValue: policyDraft.title || '—',
                    });
                  }
                  if (prev?.visibleOnWebsite !== policyDraft.visibleOnWebsite) {
                    out.push({
                      settingLabel: 'Website Visibility',
                      previousValue: String(prev?.visibleOnWebsite ?? true),
                      newValue: String(policyDraft.visibleOnWebsite ?? true),
                    });
                  }
                  if (prev?.visibleInShopkeeperPortal !== policyDraft.visibleInShopkeeperPortal) {
                    out.push({
                      settingLabel: 'Shopkeeper Portal Visibility',
                      previousValue: String(prev?.visibleInShopkeeperPortal ?? true),
                      newValue: String(policyDraft.visibleInShopkeeperPortal ?? true),
                    });
                  }
                  if (prev?.content !== policyDraft.content || prev?.contentHi !== policyDraft.contentHi) {
                    out.push({
                      settingLabel: 'Policy Text Content',
                      previousValue: 'Previous Content',
                      newValue: 'Updated Bilingual Text',
                    });
                  }
                  return out;
                })()}
                affectedRoles={['Shopkeeper', 'Public Visitors']}
                affectedModules={['Front Page Website', 'Shopkeeper Portal']}
                busy={busy}
                onCancel={() => setPolicyConfirmOpen(false)}
                onConfirm={async (reason) => {
                  setBusy(true);
                  const res = await updateCmsPolicy(selectedPolicyKey, { ...policyDraft, reason });
                  setBusy(false);
                  setPolicyConfirmOpen(false);
                  if (res.success) notify(`${selectedPolicyKey.replace(/_/g, ' ')} अपडेट हो गया।`);
                  else setErrorMsg(res.error || 'Policy save failed');
                }}
              />
            </div>
          )}

          {/* 11. PRODUCT DISPLAY PATTERN */}
          {activeTab === 'PATTERN' && (
            <ProductDisplayPatternEditor
              value={draft.productDisplayPattern}
              onChange={(nextPattern) => setDraft((d) => ({ ...d, productDisplayPattern: nextPattern }))}
              products={products}
            />
          )}

          {/* 12. CATALOGUE PDFs */}
          {activeTab === 'CATALOGUE_PDF' && <AdminCataloguePdfTab />}
        </div>

        {/* RIGHT LIVE PREVIEW (5 cols) */}
        <div className="lg:col-span-5 bg-slate-950 rounded-2xl p-4 text-white border border-slate-800 space-y-3 sticky top-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <span className="text-xs font-bold flex items-center gap-1.5">
              <Palette className="w-4 h-4 text-amber-400" />
              Live Website Preview ({draft.templateId || 'FMCG_DISTRIBUTOR'})
            </span>
            <div className="flex items-center gap-1 bg-slate-900 rounded-lg p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPreviewMode('DESKTOP')}
                className={`px-2 py-1 rounded flex items-center gap-1 ${
                  previewMode === 'DESKTOP' ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                <Monitor className="w-3 h-3" /> Desktop
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('MOBILE')}
                className={`px-2 py-1 rounded flex items-center gap-1 ${
                  previewMode === 'MOBILE' ? 'bg-slate-700 text-white' : 'text-slate-400'
                }`}
              >
                <Smartphone className="w-3 h-3" /> Mobile
              </button>
            </div>
          </div>

          <div
            className={`mx-auto rounded-xl overflow-hidden border border-slate-700 bg-white text-slate-900 transition-all ${
              previewMode === 'MOBILE' ? 'max-w-[300px]' : 'w-full'
            }`}
          >
            {draft.showAnnouncementBanner && draft.frontPageAnnouncement && (
              <div
                className="px-3 py-1.5 text-[10px] font-semibold text-white truncate"
                style={{ backgroundColor: draft.accentColor || '#d97706' }}
              >
                [{draft.announcementBadgeText}] {draft.frontPageAnnouncement}
              </div>
            )}
            <div
              className="px-3 py-2 flex items-center justify-between text-white text-xs font-bold"
              style={{ backgroundColor: draft.primaryColor || '#1e3a8a' }}
            >
              <span className="truncate">{companySettings.companyName}</span>
              <span className="text-[10px] opacity-80">Login</span>
            </div>
            {draft.heroBannerUrl && (
              <img src={draft.heroBannerUrl} alt="Banner" className="w-full h-24 object-cover" />
            )}
            <div className="p-3.5 space-y-2.5 text-[11px]">
              <div className="font-extrabold text-sm text-slate-900 leading-tight">{draft.frontPageHeadline}</div>
              <p className="text-slate-600 line-clamp-2">{draft.frontPageSubheading}</p>
              {draft.services && draft.services.length > 0 && (
                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  {draft.services.slice(0, 4).map((s) => (
                    <div key={s.id} className="p-1.5 rounded bg-slate-100 text-[10px]">
                      <div className="font-bold text-slate-900 truncate">{s.title}</div>
                      <div className="text-slate-500 truncate">{s.description}</div>
                    </div>
                  ))}
                </div>
              )}
              {draft.customSections && draft.customSections.length > 0 && (
                <div className="p-2 rounded bg-blue-50 border border-blue-100">
                  <div className="font-bold text-blue-950">{draft.customSections[0].title}</div>
                  <div className="text-[10px] text-blue-800 line-clamp-2">{draft.customSections[0].body}</div>
                </div>
              )}
              {draft.productDisplayPattern && (
                <div className="p-2 rounded bg-teal-50 border border-teal-200 text-[10px] text-teal-900 flex items-center justify-between">
                  <span className="font-bold">Catalog Layout: {draft.productDisplayPattern.layout}</span>
                  <span className="font-mono">{draft.productDisplayPattern.columnsDesktop} Cols</span>
                </div>
              )}
              <div className="pt-2 border-t border-slate-200 flex justify-between text-[10px] text-slate-500">
                <span>{draft.contactAddress || companySettings.cityStatePin}</span>
                <span>+91 {draft.whatsappNumber || companySettings.adminPhone}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ImageUploadCropModal
        isOpen={Boolean(cropTarget)}
        onClose={() => setCropTarget(null)}
        category="CMS_BANNER"
        title={
          cropTarget === 'logoUrl'
            ? 'Upload & Crop Brand Logo'
            : cropTarget === 'heroBannerUrl'
            ? 'Upload & Crop Hero Banner'
            : 'Upload & Crop Website Image'
        }
        defaultAspect={cropTarget === 'logoUrl' ? '1:1' : cropTarget === 'heroBannerUrl' ? '16:9' : '4:3'}
        initialImageUrl={
          cropTarget === 'logoUrl'
            ? draft.logoUrl
            : cropTarget === 'heroBannerUrl'
            ? draft.heroBannerUrl
            : cropTarget === 'ogImageUrl'
            ? draft.ogImageUrl
            : cropTarget === 'newGallery'
            ? newGallery.imageUrl
            : newCustom.imageUrl
        }
        onUploaded={(url) => {
          if (cropTarget === 'logoUrl') setDraft((d) => ({ ...d, logoUrl: url }));
          else if (cropTarget === 'heroBannerUrl') setDraft((d) => ({ ...d, heroBannerUrl: url }));
          else if (cropTarget === 'ogImageUrl') setDraft((d) => ({ ...d, ogImageUrl: url }));
          else if (cropTarget === 'newGallery') setNewGallery((g) => ({ ...g, imageUrl: url }));
          else if (cropTarget === 'newCustom') setNewCustom((c) => ({ ...c, imageUrl: url }));
          setCropTarget(null);
        }}
      />
    </div>
  );
};
