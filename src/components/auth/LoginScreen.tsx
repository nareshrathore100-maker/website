import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Package,
  Phone,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import {
  CataloguePdfItem,
  CmsContentSnapshot,
  CmsPolicyDocument,
  Product,
  SchemeTemplateRecord,
  WebsiteBannerItem,
} from '../../types';
import { ProductDetailModal } from '../home/ProductDetailModal';
import { CompanySlidingCatalogue, PREFERRED_COMPANY_ORDER } from '../home/CompanySlidingCatalogue';
import { ERP_VISUALS, getCategoryVisual } from '../../utils/visualAssets';
import { PWAInstallButton } from '../../pwa/PWAInstallButton';
import { LanguageIconMenu, ThemeIconMenu } from '../common/HeaderUtilityControls';

interface LoginScreenProps {
  onOpenLogin?: () => void;
  onOpenSelfRegister?: () => void;
  autoOpenLogin?: boolean;
  onAutoOpenConsumed?: () => void;
}

const CATEGORY_COPY: Record<string, { en: string; hi: string; descEn: string; descHi: string }> = {
  PAPER_CUPS: {
    en: 'Paper Cups & Disposables',
    hi: 'पेपर कप एवं डिस्पोजेबल',
    descEn: 'Food-grade plain & custom-printed disposable paper products.',
    descHi: 'फूड-ग्रेड प्लेन व कस्टम प्रिंटेड पेपर कप तथा डिस्पोजेबल उत्पाद।',
  },
  EDIBLE_OIL: {
    en: 'Edible Oils',
    hi: 'खाद्य तेल',
    descEn: 'Refined, mustard & kitchen oils in retail and bulk packs.',
    descHi: 'रिटेल और थोक पैकिंग में शुद्ध खाद्य तेल की विस्तृत श्रृंखला।',
  },
  GHEE: {
    en: 'Pure Ghee & Dairy',
    hi: 'शुद्ध घी व डेयरी',
    descEn: 'Trusted household ghee & dairy staples for daily trade.',
    descHi: 'दैनिक व्यापार हेतु विश्वसनीय घी एवं डेयरी उत्पाद।',
  },
  CONFECTIONERY: {
    en: 'Biscuits & Confectionery',
    hi: 'बिस्कुट व चॉकलेट',
    descEn: 'High-turnover biscuits, chocolates, wafers & candies.',
    descHi: 'तेज़ बिक्री वाले बिस्कुट, चॉकलेट, वेफर्स व कन्फेक्शनरी।',
  },
  SPICES: {
    en: 'Spices & Sauces',
    hi: 'मसाले एवं सॉस',
    descEn: 'Blended spices, culinary sauces & everyday condiments.',
    descHi: 'ब्रांडेड मसाले, सॉस व रसोई के आवश्यक उत्पाद।',
  },
  BEVERAGES: {
    en: 'Beverages & Refreshments',
    hi: 'पेय पदार्थ एवं रिफ्रेशमेंट',
    descEn: 'Packaged juices, tea, coffee & ready-to-serve drinks.',
    descHi: 'पैकेज्ड ड्रिंक्स, जूस, चाय व कॉफी की श्रृंखला।',
  },
  GRAINS: {
    en: 'Noodles & Pantry Staples',
    hi: 'नूडल्स एवं किराना',
    descEn: 'Instant noodles, vermicelli, salt & packaged staples.',
    descHi: 'नूडल्स, सेवइयां, नमक व पैकेज्ड किराना सामग्री।',
  },
};

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onOpenLogin,
  onOpenSelfRegister,
  autoOpenLogin,
  onAutoOpenConsumed,
}) => {
  const {
    companySettings,
    contactSettings,
    cmsState,
    cmsPolicyDocuments,
    language,
    products,
    schemes,
    websiteBanners,
    schemeTemplates,
    cataloguePdfs,
  } = useApp();

  const isHindi = language === 'hi';
  const contactIsPublished = contactSettings?.status !== 'UNPUBLISHED';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePolicyModal, setActivePolicyModal] = useState<CmsPolicyDocument | null>(null);
  const [publicPolicies, setPublicPolicies] = useState<CmsPolicyDocument[]>(cmsPolicyDocuments || []);
  const [publicBanners, setPublicBanners] = useState<WebsiteBannerItem[]>(websiteBanners || []);
  const [publicSchemeTemplates, setPublicSchemeTemplates] = useState<SchemeTemplateRecord[]>(schemeTemplates || []);
  const [publicCatalogues, setPublicCatalogues] = useState<CataloguePdfItem[]>(cataloguePdfs || []);
  const [publicCms, setPublicCms] = useState<CmsContentSnapshot | null>(cmsState?.published || null);

  // Synced catalogue filters triggered from Brands / Categories / Header Search
  const [catalogueCategory, setCatalogueCategory] = useState<string>('ALL');
  const [catalogueCompany, setCatalogueCompany] = useState<string>('ALL');
  const catalogueSearchRef = useRef<HTMLInputElement | null>(null);

  const triggerLogin = () => {
    onOpenLogin?.();
  };

  useEffect(() => {
    if (autoOpenLogin) {
      onOpenLogin?.();
      onAutoOpenConsumed?.();
    }
  }, [autoOpenLogin, onOpenLogin, onAutoOpenConsumed]);

  const [selectedProductForModal, setSelectedProductForModal] = useState<Product | null>(null);

  // Business Enquiry Form State
  const [enquiryForm, setEnquiryForm] = useState({
    name: '',
    shopName: '',
    phone: '',
    city: 'Sojat City',
    message: '',
  });
  const [enquirySending, setEnquirySending] = useState(false);
  const [enquirySuccess, setEnquirySuccess] = useState<string | null>(null);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);

  useEffect(() => {
    if (cmsState?.published) setPublicCms(cmsState.published);
    if (websiteBanners?.length) setPublicBanners(websiteBanners);
    if (schemeTemplates?.length) setPublicSchemeTemplates(schemeTemplates);
    if (cataloguePdfs?.length) setPublicCatalogues(cataloguePdfs);

    let mounted = true;
    fetch('/api/public/catalog')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data) return;
        if (data.publishedCms) setPublicCms(data.publishedCms);
        if (Array.isArray(data.websiteBanners)) setPublicBanners(data.websiteBanners);
        if (Array.isArray(data.schemeTemplates)) setPublicSchemeTemplates(data.schemeTemplates);
        if (Array.isArray(data.cataloguePdfs)) setPublicCatalogues(data.cataloguePdfs);
      })
      .catch(() => {});

    fetch('/api/cms-policies')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (mounted && Array.isArray(data?.policies)) {
          setPublicPolicies(data.policies);
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, [cmsState, websiteBanners, schemeTemplates, cataloguePdfs]);

  const cms: Partial<CmsContentSnapshot> = publicCms || {};

  useEffect(() => {
    if (cms.seoTitle) document.title = cms.seoTitle;
    if (cms.seoDescription) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute('content', cms.seoDescription);
    }
  }, [cms.seoTitle, cms.seoDescription]);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [mobileMenuOpen]);

  const configuredSectionMap = new Map((cms.sections || []).map((s) => [String(s.key), s]));
  const hasSectionConfig = Array.isArray(cms.sections) && cms.sections.length > 0;
  const isSectionVisible = (key: string, aliasKeys: string[] = []) => {
    if (!hasSectionConfig) return true;
    const direct = configuredSectionMap.get(key);
    if (direct !== undefined) return direct.visible;
    for (const alias of aliasKeys) {
      const found = configuredSectionMap.get(alias);
      if (found !== undefined) return found.visible;
    }
    return true;
  };

  const activeProducts = useMemo(
    () => products.filter((p) => !p.isArchived && p.availability !== 'HIDDEN_FROM_SHOPKEEPER'),
    [products]
  );

  // Genuine Brands derived strictly from real database products & CMS featuredBrands
  const brandShowcase = useMemo(() => {
    const countMap = new Map<string, { name: string; count: number; tagline?: string }>();
    activeProducts.forEach((p) => {
      const comp = (p.company || p.brand || 'Monika Industries').trim();
      const existing = countMap.get(comp);
      if (existing) existing.count += 1;
      else countMap.set(comp, { name: comp, count: 1 });
    });

    (cms.featuredBrands || []).forEach((fb) => {
      const key = fb.name.trim();
      if (!key) return;
      const existing = countMap.get(key);
      if (existing) existing.tagline = fb.tagline;
      else countMap.set(key, { name: key, count: 0, tagline: fb.tagline });
    });

    return Array.from(countMap.values()).sort((a, b) => {
      const iA = PREFERRED_COMPANY_ORDER.indexOf(a.name);
      const iB = PREFERRED_COMPANY_ORDER.indexOf(b.name);
      if (iA !== -1 && iB !== -1) return iA - iB;
      if (iA !== -1) return -1;
      if (iB !== -1) return 1;
      return b.count - a.count;
    });
  }, [activeProducts, cms.featuredBrands]);

  // Genuine Product Categories derived dynamically from active database products
  const categoryShowcase = useMemo(() => {
    const map = new Map<string, { id: string; count: number; sampleImg?: string }>();
    activeProducts.forEach((p) => {
      const cat = p.category || 'GENERAL';
      const existing = map.get(cat);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(cat, { id: cat, count: 1, sampleImg: p.imageUrl });
      }
    });
    const order = ['PAPER_CUPS', 'EDIBLE_OIL', 'GHEE', 'CONFECTIONERY', 'SPICES', 'BEVERAGES', 'GRAINS'];
    return Array.from(map.values()).sort((a, b) => {
      const iA = order.indexOf(a.id);
      const iB = order.indexOf(b.id);
      if (iA !== -1 && iB !== -1) return iA - iB;
      if (iA !== -1) return -1;
      if (iB !== -1) return 1;
      return b.count - a.count;
    });
  }, [activeProducts]);

  // Active, non-expired Schemes & Promotional Offers only
  const todayIso = new Date().toISOString().slice(0, 10);
  const activeSchemes = useMemo(
    () =>
      (schemes || []).filter(
        (s) => s.isActive !== false && (!s.endDate || s.endDate >= todayIso)
      ),
    [schemes, todayIso]
  );

  const activeSchemeTemplates = useMemo(
    () =>
      publicSchemeTemplates.filter(
        (st) =>
          st.status === 'PUBLISHED' &&
          st.publishToWebsite &&
          (!st.endDate || st.endDate >= todayIso)
      ),
    [publicSchemeTemplates, todayIso]
  );

  const activeBanners = useMemo(
    () =>
      publicBanners.filter(
        (b) =>
          b.approvalStatus === 'PUBLISHED' &&
          b.isActive &&
          (!b.endDate || b.endDate >= todayIso)
      ),
    [publicBanners, todayIso]
  );

  const hasAnyActiveOffers =
    activeSchemes.length > 0 || activeSchemeTemplates.length > 0 || activeBanners.length > 0;

  const visiblePublicCatalogues = useMemo(
    () =>
      publicCatalogues.filter(
        (c) =>
          c.isActive &&
          c.isPublished &&
          c.approvalStatus === 'PUBLISHED' &&
          c.accessLevel !== 'SELECTED_ROLES'
      ),
    [publicCatalogues]
  );

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleHeaderSearchClick = () => {
    scrollToSection('catalogue');
    setTimeout(() => {
      catalogueSearchRef.current?.focus();
    }, 350);
  };

  const handleSelectBrand = (brandName: string) => {
    setCatalogueCompany(brandName);
    setCatalogueCategory('ALL');
    scrollToSection('catalogue');
  };

  const handleSelectCategory = (categoryId: string) => {
    setCatalogueCategory(categoryId);
    setCatalogueCompany('ALL');
    scrollToSection('catalogue');
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnquiryError(null);
    setEnquirySuccess(null);
    setEnquirySending(true);
    try {
      const resp = await fetch('/api/public/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...enquiryForm, source: 'LANDING_PAGE' }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.error || 'Enquiry submission failed');
      }
      setEnquirySuccess(
        isHindi
          ? 'आपका व्यापारिक संदेश सफलतापूर्वक दर्ज हो गया है। हमारी टीम शीघ्र संपर्क करेगी।'
          : 'Your business enquiry has been received. Our team will reach out shortly.'
      );
      setEnquiryForm({ name: '', shopName: '', phone: '', city: 'Sojat City', message: '' });
    } catch (err) {
      setEnquiryError(err instanceof Error ? err.message : 'Submission error');
    } finally {
      setEnquirySending(false);
    }
  };

  const announcementVisible =
    (cms.showAnnouncementBanner ?? companySettings.showAnnouncementBanner) !== false &&
    Boolean(cms.frontPageAnnouncement || companySettings.frontPageAnnouncement);

  const navItems = [
    { id: 'hero', label: isHindi ? 'होम' : 'Home' },
    ...(isSectionVisible('CATALOGUE', ['FEATURED_PRODUCTS'])
      ? [{ id: 'catalogue', label: isHindi ? 'कैटलॉग' : 'Catalogue' }]
      : []),
    ...(brandShowcase.length > 0 ? [{ id: 'brands', label: isHindi ? 'ब्रांड्स' : 'Brands' }] : []),
    ...(categoryShowcase.length > 0 ? [{ id: 'categories', label: isHindi ? 'श्रेणियां' : 'Categories' }] : []),
    ...(hasAnyActiveOffers ? [{ id: 'schemes', label: isHindi ? 'स्कीम्स' : 'Schemes' }] : []),
    ...(isSectionVisible('ABOUT') ? [{ id: 'about', label: isHindi ? 'परिचय' : 'About' }] : []),
    ...(contactIsPublished || cms.enquiryEnabled !== false
      ? [{ id: 'contact', label: isHindi ? 'संपर्क' : 'Contact' }]
      : []),
  ];

  const businessHighlights = [
    {
      num: '01',
      title: isHindi ? 'FMCG वितरण' : 'FMCG Distribution',
      sub: isHindi ? 'व्यवस्थित थोक सप्लाई' : 'Structured wholesale supply',
    },
    {
      num: '02',
      title: isHindi ? 'विविध उत्पाद श्रेणियां' : 'Multiple Product Categories',
      sub: isHindi ? 'किराना, तेल, मसाले व पेय' : 'Staples, oils, spices & snacks',
    },
    {
      num: '03',
      title: isHindi ? 'विश्वसनीय ब्रांड पोर्टफोलियो' : 'Trusted Brand Portfolio',
      sub: isHindi ? 'अग्रणी राष्ट्रीय ब्रांड्स' : 'Leading FMCG company range',
    },
    {
      num: '04',
      title: isHindi ? 'पेपर कप व डिस्पोजेबल' : 'Paper Products & Disposables',
      sub: isHindi ? 'इन-हाउस पेपर कप उत्पादन' : 'In-house paper cup manufacturing',
    },
    {
      num: '05',
      title: isHindi ? 'रिटेलर ऑर्डरिंग पोर्टल' : 'Retailer Ordering Platform',
      sub: isHindi ? 'डिजिटल ऑर्डर व बिल ट्रैकिंग' : 'Direct B2B ordering & tracking',
    },
  ];

  const companyDisplayName = companySettings.companyName || 'MONIKA INDUSTRIES';
  const heroHeadline =
    cms.frontPageHeadline ||
    (isHindi
      ? 'विश्वसनीय FMCG वितरण और प्रीमियम पेपर उत्पादों का आधुनिक व्यापारिक केंद्र'
      : 'Trusted FMCG Distribution & Modern Paper Cup Manufacturing');
  const heroSubheading =
    cms.frontPageSubheading ||
    companySettings.frontPageSubheading ||
    (isHindi
      ? 'मोनिका इंडस्ट्रीज सोजत सिटी के माध्यम से प्रमुख ब्रांड्स के उत्पाद, पेपर कप एवं सुगम रिटेलर ऑर्डरिंग सेवा प्राप्त करें।'
      : 'Serving retail partners with a curated portfolio of everyday FMCG brands, food-grade disposable paper cups, and streamlined digital ordering.');

  const resolvedAddress = isHindi
    ? contactSettings.officeAddressHi ||
      contactSettings.officeAddress ||
      cms.contactAddress ||
      `${companySettings.address}, ${companySettings.cityStatePin}`
    : contactSettings.officeAddress ||
      cms.contactAddress ||
      `${companySettings.address}, ${companySettings.cityStatePin}`;

  const primaryPhone =
    contactSettings.companyPhone ||
    contactSettings.customerSupportPhone ||
    cms.contactPhone ||
    companySettings.adminPhone;

  const whatsappPhone =
    contactSettings.whatsappNumber || cms.whatsappNumber || companySettings.whatsappSupportNumber;

  return (
    <div className="min-h-screen bg-[var(--erp-bg)] text-[var(--erp-text)] font-sans transition-colors">
      {/* Optional Slim Admin Announcement Bar */}
      {announcementVisible && (
        <div className="bg-[#0B1528] text-[#FAF8F4] px-4 py-2 text-xs border-b border-[#C8A258]/20">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2.5 text-center">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C8A258] shrink-0">
              {cms.announcementBadgeText || companySettings.announcementBadgeText || (isHindi ? 'सूचना' : 'NOTICE')}
            </span>
            <span className="h-3 w-px bg-white/20 hidden sm:inline-block" />
            <span className="text-[#E6E2D8] truncate">
              {cms.frontPageAnnouncement || companySettings.frontPageAnnouncement}
            </span>
          </div>
        </div>
      )}

      {/* A. PREMIUM STICKY NAVIGATION HEADER */}
      <header className="sticky top-0 z-40 bg-[var(--erp-bg)]/92 backdrop-blur-md border-b border-[var(--erp-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-4">
          {/* Original Monika Industries Brand Lockup (Clean, Zero Clutter) */}
          <button
            type="button"
            onClick={() => scrollToSection('hero')}
            className="flex items-center gap-3 min-w-0 cursor-pointer text-left group"
          >
            <img
              src={cms.logoUrl || '/icon.svg'}
              alt="Monika Industries"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-[#C8A258]/40 bg-[#0B1528] shrink-0 shadow-xs"
            />
            <span className="text-sm sm:text-base font-bold tracking-[0.06em] uppercase text-[var(--erp-text)] truncate">
              {companyDisplayName}
            </span>
          </button>

          {/* Clean Single-Line Navigation */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Primary Navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-[13px] font-medium text-[var(--erp-muted)] hover:text-[var(--erp-text)] transition-colors cursor-pointer whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Minimal Utility Icons + Account CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleHeaderSearchClick}
              aria-label={isHindi ? 'कैटलॉग खोजें' : 'Search catalogue'}
              title={isHindi ? 'उत्पाद खोजें' : 'Search products'}
              className="w-9 h-9 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:border-[var(--erp-gold)] text-[var(--erp-text)] flex items-center justify-center transition cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <LanguageIconMenu tone="surface" />
            <ThemeIconMenu tone="surface" />

            <button
              type="button"
              onClick={() => triggerLogin()}
              className="h-9 px-3.5 sm:px-4 rounded-lg bg-[#0B1528] dark:bg-[#0D7A6F] hover:bg-[#16366B] dark:hover:bg-[#129486] text-[#FAF8F4] text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-3.5 h-3.5 text-[#C8A258] dark:text-white" />
              <span>{isHindi ? 'लॉगिन' : 'Login'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden w-9 h-9 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] flex items-center justify-center cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
        >
          <div
            className="fixed inset-0 bg-[#091120]/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[86vw] h-full bg-[var(--erp-surface)] border-l border-[var(--erp-border)] flex flex-col justify-between p-6 shadow-2xl mi-animate-in">
            <div className="space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-[var(--erp-border)]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={cms.logoUrl || '/icon.svg'}
                    alt="Monika Industries"
                    className="w-8 h-8 rounded-lg bg-[#0B1528] border border-[#C8A258]/40 shrink-0"
                  />
                  <span className="text-xs font-bold tracking-[0.06em] uppercase text-[var(--erp-text)] truncate">
                    {companyDisplayName}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-9 h-9 rounded-lg border border-[var(--erp-border)] flex items-center justify-center text-[var(--erp-text)] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                {navItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="w-full text-left px-3 py-3 rounded-xl text-sm font-semibold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center justify-between cursor-pointer transition"
                  >
                    <span>{item.label}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--erp-muted)]" />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-4 border-t border-[var(--erp-border)]">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  triggerLogin();
                }}
                className="w-full py-3 px-4 rounded-xl bg-[#0B1528] dark:bg-[#0D7A6F] text-[#FAF8F4] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4 text-[#C8A258] dark:text-white" />
                <span>{isHindi ? 'पार्टनर पोर्टल लॉगिन' : 'Retailer & Staff Login'}</span>
              </button>

              {onOpenSelfRegister && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenSelfRegister();
                  }}
                  className="w-full py-2.5 px-4 rounded-xl border border-[var(--erp-border)] text-[var(--erp-text)] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Store className="w-4 h-4 text-[var(--erp-gold)]" />
                  <span>{isHindi ? 'अपनी दुकान पंजीकृत करें' : 'Register Your Shop'}</span>
                </button>
              )}

              <div className="pt-1 flex justify-center">
                <PWAInstallButton label={isHindi ? 'ऐप इंस्टॉल करें' : 'Install App'} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* B. PREMIUM ASYMMETRIC EDITORIAL HERO SECTION */}
      {isSectionVisible('HERO') && (
        <section
          id="hero"
          className="relative overflow-hidden border-b border-[var(--erp-border)] bg-[var(--erp-bg)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 lg:py-22">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Editorial Copy Column */}
              <div className="lg:col-span-5 space-y-6 mi-animate-in">
                <div className="flex items-center gap-3">
                  <span className="w-8 h-px bg-[var(--erp-gold)]" />
                  <span className="mi-kicker">
                    {companySettings.cityStatePin || 'Sojat City · Rajasthan'}
                  </span>
                </div>

                <h1
                  className="font-editorial font-semibold text-[var(--erp-text)] leading-[1.08] tracking-tight"
                  style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.65rem)', textWrap: 'balance' }}
                >
                  {heroHeadline}
                </h1>

                <p className="text-sm sm:text-base text-[var(--erp-muted)] leading-relaxed max-w-xl">
                  {heroSubheading}
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => scrollToSection('catalogue')}
                    className="min-h-[46px] px-6 py-3 rounded-lg bg-[#0D7A6F] hover:bg-[#0A635A] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer shadow-xs"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    <span>{isHindi ? 'उत्पाद देखें' : 'Explore Products'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => triggerLogin()}
                    className="min-h-[46px] px-6 py-3 rounded-lg bg-[#0B1528] dark:bg-[var(--erp-surface-2)] hover:bg-[#16366B] text-[#FAF8F4] border border-[#C8A258]/30 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <span>{isHindi ? 'लॉगिन / ऑर्डर करें' : 'Login / Order Now'}</span>
                    <ArrowRight className="w-4 h-4 text-[#C8A258]" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[var(--erp-border)] text-xs text-[var(--erp-muted)]">
                  {onOpenSelfRegister && (
                    <button
                      type="button"
                      onClick={onOpenSelfRegister}
                      className="inline-flex items-center gap-1.5 font-semibold text-[var(--erp-text)] hover:text-[var(--erp-teal)] transition cursor-pointer"
                    >
                      <Store className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                      <span>{isHindi ? 'नए रिटेलर के रूप में जुड़ें' : 'Register Your Shop'}</span>
                    </button>
                  )}
                  <PWAInstallButton compact label={isHindi ? 'ऐप इंस्टॉल' : 'Install App'} />
                </div>
              </div>

              {/* Right Asymmetric Editorial Studio Visual Composition */}
              <div className="lg:col-span-7">
                <div className="grid grid-cols-12 gap-3.5 sm:gap-4 items-stretch">
                  {/* Primary Hero Editorial Showcase */}
                  <div className="col-span-12 relative rounded-2xl overflow-hidden border border-[var(--erp-border)] bg-[#0B1528] shadow-[0_24px_60px_rgba(11,21,40,0.14)]">
                    <div className="aspect-[16/10] w-full overflow-hidden">
                      <img
                        src={cms.heroBannerUrl || ERP_VISUALS.royalHero}
                        alt={companyDisplayName}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1528]/90 via-[#0B1528]/35 to-transparent p-5 sm:p-6 flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D8B774]">
                          {isHindi ? 'वितरण एवं विनिर्माण' : 'DISTRIBUTION & MANUFACTURING'}
                        </p>
                        <p className="font-editorial text-lg sm:text-xl text-[#FAF8F4] mt-0.5">
                          {isHindi
                            ? 'रोज़मर्रा के ब्रांड्स व पेपर उत्पाद'
                            : 'Everyday FMCG Brands & Paper Goods'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => scrollToSection('categories')}
                        className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 backdrop-blur-sm text-[#FAF8F4] text-xs font-semibold border border-white/15 transition cursor-pointer shrink-0"
                      >
                        <span>{isHindi ? 'श्रेणियां' : 'Categories'}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#D8B774]" />
                      </button>
                    </div>
                  </div>

                  {/* Two Asymmetric Editorial Inset Frames */}
                  <div className="col-span-6 rounded-2xl overflow-hidden border border-[var(--erp-border)] bg-[var(--erp-surface)] group">
                    <div className="aspect-[16/10] overflow-hidden">
                      <img
                        src={ERP_VISUALS.paperCups}
                        alt={isHindi ? 'पेपर कप निर्माण' : 'Paper Cup Manufacturing'}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--erp-text)] truncate">
                        {isHindi ? 'पेपर कप व डिस्पोजेबल' : 'Paper Cups & Disposables'}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--erp-gold)] shrink-0">01</span>
                    </div>
                  </div>

                  <div className="col-span-6 rounded-2xl overflow-hidden border border-[var(--erp-border)] bg-[var(--erp-surface)] group">
                    <div className="aspect-[16/10] overflow-hidden">
                      <img
                        src={ERP_VISUALS.oilsStaples}
                        alt={isHindi ? 'खाद्य तेल एवं किराना' : 'Edible Oils & Pantry Staples'}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </div>
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--erp-text)] truncate">
                        {isHindi ? 'खाद्य तेल व किराना' : 'Oils, Spices & Staples'}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--erp-gold)] shrink-0">02</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* C. GENUINE BUSINESS HIGHLIGHTS ARCHITECTURAL STRIP */}
      <section className="bg-[var(--erp-surface)] border-b border-[var(--erp-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[var(--erp-border)]">
            {businessHighlights.map((item) => (
              <div key={item.num} className="py-5 sm:px-5 first:sm:pl-0 last:sm:pr-0 space-y-1">
                <span className="text-[11px] font-mono font-semibold text-[var(--erp-gold)]">
                  {item.num}
                </span>
                <h2 className="text-xs sm:text-[13px] font-bold text-[var(--erp-text)] leading-snug">
                  {item.title}
                </h2>
                <p className="text-[11px] text-[var(--erp-muted)] leading-relaxed">{item.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* D. FEATURED BRANDS SHOWCASE */}
      {isSectionVisible('BRANDS') && brandShowcase.length > 0 && (
        <section id="brands" className="py-14 sm:py-18 bg-[var(--erp-bg)] border-b border-[var(--erp-border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="mi-kicker">{isHindi ? 'ब्रांड पोर्टफोलियो' : 'PORTFOLIO OF BRANDS'}</p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--erp-text)]">
                  {isHindi ? 'प्रमुख वितरण एवं पार्टनर ब्रांड्स' : 'Featured Brands We Distribute'}
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-[var(--erp-muted)] max-w-md">
                {isHindi
                  ? 'किसी भी ब्रांड पर क्लिक करें और उसके सभी सूचीबद्ध उत्पाद तुरंत कैटलॉग में देखें।'
                  : 'Select any brand below to filter our live catalogue by manufacturer.'}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
              {brandShowcase.map((brand) => (
                <button
                  key={brand.name}
                  type="button"
                  onClick={() => handleSelectBrand(brand.name)}
                  className="group p-4 sm:p-5 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] hover:border-[var(--erp-gold)] text-left flex flex-col justify-between gap-3 transition-all duration-150 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-editorial text-lg font-semibold text-[var(--erp-text)] group-hover:text-[var(--erp-teal)] transition-colors leading-tight">
                      {brand.name}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-[var(--erp-muted)] group-hover:text-[var(--erp-gold)] group-hover:translate-x-0.5 transition shrink-0 mt-1" />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[var(--erp-muted)] pt-2 border-t border-[var(--erp-border)]/70">
                    <span className="truncate">{brand.tagline || (isHindi ? 'उत्पाद देखें' : 'View range')}</span>
                    {brand.count > 0 && (
                      <span className="font-mono tabular-nums text-[var(--erp-text)] font-semibold shrink-0 ml-2">
                        {brand.count}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* E. PRODUCT CATEGORIES EDITORIAL GRID */}
      {categoryShowcase.length > 0 && (
        <section
          id="categories"
          className="py-14 sm:py-20 bg-[var(--erp-surface)] border-b border-[var(--erp-border)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="mi-kicker">{isHindi ? 'उत्पाद श्रेणियां' : 'SHOP BY CATEGORY'}</p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--erp-text)]">
                  {isHindi ? 'व्यापारिक श्रेणियों का अन्वेषण करें' : 'Explore Product Categories'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCatalogueCategory('ALL');
                  setCatalogueCompany('ALL');
                  scrollToSection('catalogue');
                }}
                className="self-start sm:self-auto text-xs font-semibold text-[var(--erp-text)] hover:text-[var(--erp-teal)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span>{isHindi ? 'संपूर्ण कैटलॉग देखें' : 'View Full Catalogue'}</span>
                <ArrowRight className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {categoryShowcase.map((cat, idx) => {
                const copy = CATEGORY_COPY[cat.id];
                const title = copy
                  ? isHindi
                    ? copy.hi
                    : copy.en
                  : cat.id.replace(/_/g, ' ');
                const desc = copy
                  ? isHindi
                    ? copy.descHi
                    : copy.descEn
                  : isHindi
                  ? 'रिटेल एवं थोक पैकिंग विकल्प उपलब्ध।'
                  : 'Retail and wholesale carton configurations available.';
                const visual = getCategoryVisual(cat.id);

                return (
                  <div
                    key={cat.id}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`group rounded-2xl overflow-hidden bg-[var(--erp-bg)] border border-[var(--erp-border)] hover:border-[var(--erp-gold)] transition-all duration-200 hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between ${
                      idx === 0 && categoryShowcase.length >= 4 ? 'sm:col-span-2 lg:col-span-2' : ''
                    }`}
                  >
                    <div
                      className={`w-full overflow-hidden bg-[var(--erp-surface-2)] ${
                        idx === 0 && categoryShowcase.length >= 4 ? 'aspect-[21/9]' : 'aspect-[4/3]'
                      }`}
                    >
                      <img
                        src={visual}
                        alt={title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        loading="lazy"
                      />
                    </div>

                    <div className="p-5 sm:p-6 flex items-end justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[var(--erp-gold)] font-semibold">
                          {cat.count} {isHindi ? 'उत्पाद' : 'SKUs'}
                        </span>
                        <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[var(--erp-text)] group-hover:text-[var(--erp-teal)] transition-colors">
                          {title}
                        </h3>
                        <p className="text-xs text-[var(--erp-muted)] line-clamp-2">{desc}</p>
                      </div>

                      <span className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface)] group-hover:bg-[#0B1528] group-hover:text-[#FAF8F4] group-hover:border-[#0B1528] text-xs font-semibold transition">
                        <span className="hidden sm:inline">{isHindi ? 'देखें' : 'Explore'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* F. FEATURED PRODUCTS & REDESIGNED PRODUCT CATALOGUE */}
      {isSectionVisible('CATALOGUE', ['FEATURED_PRODUCTS']) && (
        <section
          id="catalogue"
          className="py-16 sm:py-22 bg-[var(--erp-bg)] border-b border-[var(--erp-border)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
            <CompanySlidingCatalogue
              products={products}
              pattern={cms.productDisplayPattern}
              onOpenProductModal={(p) => setSelectedProductForModal(p)}
              onOpenLogin={() => triggerLogin()}
              isHindi={isHindi}
              externalCategory={catalogueCategory}
              externalCompany={catalogueCompany}
              onClearExternalFilters={() => {
                setCatalogueCategory('ALL');
                setCatalogueCompany('ALL');
              }}
              searchInputRef={catalogueSearchRef}
            />

            {/* Published Company Catalogue PDFs (if Admin published any) */}
            {isSectionVisible('CATALOGUE_PDF') && visiblePublicCatalogues.length > 0 && (
              <div id="catalogue-pdfs" className="pt-10 border-t border-[var(--erp-border)] space-y-6">
                <div className="space-y-1">
                  <p className="mi-kicker">{isHindi ? 'डाउनलोड करने योग्य ब्रोशर' : 'DIGITAL BROCHURES'}</p>
                  <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--erp-text)]">
                    {isHindi ? 'आधिकारिक उत्पाद कैटलॉग (PDF)' : 'Official Product Catalogues'}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {visiblePublicCatalogues.map((cat) => (
                    <div
                      key={cat.id}
                      className="rounded-2xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-5 flex flex-col justify-between gap-4 hover:border-[var(--erp-gold)] transition"
                    >
                      <div className="flex items-start gap-4">
                        {cat.coverImageUrl ? (
                          <img
                            src={cat.coverImageUrl}
                            alt={cat.title}
                            className="w-16 h-22 rounded-xl object-cover border border-[var(--erp-border)] shrink-0"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-16 h-22 rounded-xl bg-[#0B1528] text-[#C8A258] border border-[#C8A258]/25 flex items-center justify-center shrink-0">
                            <FileText className="w-6 h-6" />
                          </div>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-[var(--erp-gold)]">
                            {cat.brand || cat.category || companyDisplayName}
                          </span>
                          <h4 className="font-semibold text-sm text-[var(--erp-text)] line-clamp-2">
                            {cat.title}
                          </h4>
                          {cat.description && (
                            <p className="text-xs text-[var(--erp-muted)] line-clamp-2">{cat.description}</p>
                          )}
                          <p className="text-[10px] font-mono text-[var(--erp-muted)] pt-1">
                            PDF · {Math.max(1, Math.round((cat.fileSizeBytes || 102400) / 1024))} KB
                          </p>
                        </div>
                      </div>

                      {cat.accessLevel === 'PUBLIC' ? (
                        <a
                          href={`/api/catalogues/${encodeURIComponent(cat.id)}/file?download=1`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full py-2.5 px-4 rounded-lg bg-[#0B1528] dark:bg-[#0D7A6F] hover:bg-[#16366B] text-[#FAF8F4] text-xs font-semibold flex items-center justify-center gap-2 transition"
                        >
                          <Download className="w-3.5 h-3.5 text-[#C8A258] dark:text-white" />
                          <span>{isHindi ? 'PDF डाउनलोड करें' : 'Download Catalogue PDF'}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => triggerLogin()}
                          className="w-full py-2.5 px-4 rounded-lg border border-[var(--erp-border)] hover:border-[var(--erp-gold)] text-[var(--erp-text)] text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                        >
                          <Lock className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                          <span>{isHindi ? 'डाउनलोड हेतु लॉगिन करें' : 'Partner Login to Download'}</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* G. WHY CHOOSE MONIKA INDUSTRIES (ASYMMETRIC EDITORIAL LAYOUT) */}
      <section className="py-16 sm:py-22 bg-[var(--erp-surface)] border-b border-[var(--erp-border)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
            <p className="mi-kicker">{isHindi ? 'हमारी कार्यप्रणाली' : 'WHY PARTNER WITH US'}</p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--erp-text)] leading-tight">
              {isHindi
                ? 'रिटेल पार्टनर्स के लिए निर्मित सुव्यवस्थित FMCG सप्लाई सिस्टम'
                : 'Built for Reliable Retail Replenishment & Paper Supply'}
            </h2>
            <p className="text-sm text-[var(--erp-muted)] leading-relaxed">
              {isHindi
                ? 'मोनिका इंडस्ट्रीज थोक वितरण, पेपर कप उत्पादन और डिजिटल रिटेलर ऑर्डरिंग को एक सुसंगत मंच पर जोड़ता है।'
                : 'Monika Industries brings together multi-brand FMCG distribution, in-house paper cup manufacturing, and organized digital order management.'}
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-[var(--erp-border)] border-t border-b border-[var(--erp-border)]">
            {[
              {
                idx: '01',
                title: isHindi ? 'सुव्यवस्थित FMCG वितरण' : 'Organized FMCG Distribution',
                body: isHindi
                  ? 'दैनिक आवश्यकता के खाद्य तेल, मसाले, बिस्कुट, पेय पदार्थ एवं किराना उत्पादों की नियमित आपूर्ति।'
                  : 'Consistent wholesale supply across essential grocery, edible oils, confectionery, spices, and beverage lines.',
              },
              {
                idx: '02',
                title: isHindi ? 'अनेक ब्रांड्स और श्रेणियां एक स्थान पर' : 'Multiple Brands & Categories Under One Roof',
                body: isHindi
                  ? 'रिटेल दुकानदारों को विभिन्न प्रमुख कंपनियों के उत्पाद एक ही पोर्टल और ऑर्डर प्रक्रिया में उपलब्ध।'
                  : 'Retailers source multiple partner companies and product categories through a single consolidated ordering desk.',
              },
              {
                idx: '03',
                title: isHindi ? 'रिटेलर ऑर्डरिंग सुविधा' : 'Convenient Retailer Ordering',
                body: isHindi
                  ? 'कार्टन और लूज़ पीस में सीधे ऑनलाइन ऑर्डर दर्ज करें, ऑर्डर इतिहास देखें और डिजिटल रसीद प्राप्त करें।'
                  : 'Place Carton or Loose Piece orders directly through the Retailer Portal with clear packing specifications.',
              },
              {
                idx: '04',
                title: isHindi ? 'पेपर कप व डिस्पोजेबल उत्पाद' : 'Paper Products & Disposable Items',
                body: isHindi
                  ? 'स्वच्छ, फूड-ग्रेड पेपर कप और डिस्पोजेबल आइटम्स का सोजत सिटी स्थित इकाई में उत्पादन एवं आपूर्ति।'
                  : 'Dedicated supply of plain and custom-printed food-grade disposable paper cups alongside FMCG lines.',
              },
              {
                idx: '05',
                title: isHindi ? 'ऑर्डर ट्रैकिंग व ग्राहक सहायता' : 'Order Tracking & Dedicated Support',
                body: isHindi
                  ? 'पैकिंग से लेकर बिलिंग और डिलीवरी तक प्रत्येक चरण की पारदर्शी जानकारी तथा समर्पित सहायता टीम।'
                  : 'Clear visibility from packing to billing and dispatch, backed by responsive billing and order support.',
              },
            ].map((pillar) => (
              <div key={pillar.idx} className="py-5 sm:py-6 flex items-start gap-5">
                <span className="font-mono text-xs font-semibold text-[var(--erp-gold)] pt-1 shrink-0">
                  {pillar.idx}
                </span>
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-[var(--erp-text)]">{pillar.title}</h3>
                  <p className="text-xs sm:text-sm text-[var(--erp-muted)] leading-relaxed">{pillar.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* H. RETAILER / SHOPKEEPER ROYAL INVITATION BAND */}
      <section className="bg-[#0B1528] text-[#FAF8F4] relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="rounded-2xl border border-[#C8A258]/25 bg-[#101E38]/90 p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
            <div className="space-y-3 max-w-2xl">
              <div className="flex items-center gap-3">
                <span className="w-7 h-px bg-[#C8A258]" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#C8A258]">
                  {isHindi ? 'रिटेलर एवं पार्टनर पोर्टल' : 'RETAILER & PARTNER PORTAL'}
                </span>
              </div>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FAF8F4] leading-tight">
                {isHindi
                  ? 'अपने व्यापार के लिए डिजिटल ऑर्डरिंग शुरू करें'
                  : 'Order Directly Through Your Retailer Account'}
              </h2>
              <p className="text-sm text-[#B7C4D8] leading-relaxed">
                {isHindi
                  ? 'लॉगिन कर अपने अधिकृत कैटलॉग, सक्रिय स्कीम्स, ऑर्डर स्टेटस और खाता विवरण को मोबाइल या डेस्कटॉप से आसानी से प्रबंधित करें।'
                  : 'Access your authorized product catalogue, active trade schemes, live order status, and account statements seamlessly across mobile and desktop.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => triggerLogin()}
                className="min-h-[46px] px-6 py-3 rounded-lg bg-[#0D7A6F] hover:bg-[#129486] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{isHindi ? 'रिटेलर लॉगिन' : 'Retailer Login'}</span>
              </button>

              {onOpenSelfRegister && (
                <button
                  type="button"
                  onClick={onOpenSelfRegister}
                  className="min-h-[46px] px-6 py-3 rounded-lg bg-white/8 hover:bg-white/14 border border-[#C8A258]/40 text-[#FAF8F4] text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <Store className="w-4 h-4 text-[#C8A258]" />
                  <span>{isHindi ? 'नई दुकान पंजीकृत करें' : 'Register Your Shop'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => scrollToSection('catalogue')}
                className="min-h-[46px] px-5 py-3 rounded-lg text-[#D8B774] hover:text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <span>{isHindi ? 'कैटलॉग देखें' : 'Explore Catalogue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* I. ACTIVE SCHEMES & OFFERS (NON-EXPIRED ONLY) */}
      {hasAnyActiveOffers && (
        <section
          id="schemes"
          className="py-16 sm:py-22 bg-[var(--erp-bg)] border-b border-[var(--erp-border)]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1.5">
                <p className="mi-kicker">{isHindi ? 'सक्रिय व्यापारिक योजनाएं' : 'ACTIVE TRADE OFFERS'}</p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--erp-text)]">
                  {isHindi ? 'चालू स्कीम्स एवं रिटेलर ऑफर्स' : 'Current Schemes & Promotions'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => triggerLogin()}
                className="self-start sm:self-auto text-xs font-semibold text-[var(--erp-teal)] hover:underline inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                <span>{isHindi ? 'लॉगिन कर स्कीम का लाभ लें' : 'Sign in to claim active offers'}</span>
              </button>
            </div>

            {/* Active Published Website Banners */}
            {activeBanners.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activeBanners.map((b) => (
                  <div
                    key={b.id}
                    className="rounded-2xl overflow-hidden bg-[var(--erp-surface)] border border-[var(--erp-border)] flex flex-col sm:flex-row items-stretch"
                  >
                    {b.imageUrl && (
                      <img
                        src={b.imageUrl}
                        alt={b.titleEn}
                        className="w-full sm:w-44 h-40 sm:h-auto object-cover shrink-0"
                        loading="lazy"
                      />
                    )}
                    <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[var(--erp-gold)] font-semibold">
                          {b.placement.replace(/_/g, ' ')}
                        </span>
                        <h3 className="font-editorial text-lg font-semibold text-[var(--erp-text)]">
                          {isHindi && b.titleHi ? b.titleHi : b.titleEn}
                        </h3>
                        {(b.subtitleHi || b.subtitleEn) && (
                          <p className="text-xs text-[var(--erp-muted)]">
                            {isHindi && b.subtitleHi ? b.subtitleHi : b.subtitleEn}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => triggerLogin()}
                        className="self-start text-xs font-semibold text-[var(--erp-teal)] inline-flex items-center gap-1 hover:underline cursor-pointer"
                      >
                        <span>{b.ctaLabel || (isHindi ? 'ऑफर देखें' : 'View Offer')}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Published Scheme Templates */}
            {activeSchemeTemplates.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {activeSchemeTemplates.slice(0, 6).map((st) => (
                  <div
                    key={st.id}
                    className="p-6 rounded-2xl bg-[#0B1528] text-[#FAF8F4] border border-[#C8A258]/30 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.15em]">
                        <span className="text-[#C8A258]">{st.brandOrCompany}</span>
                        <span className="text-[#9FB0CC]">{st.templateKey.replace(/_/g, ' ')}</span>
                      </div>
                      <h3 className="font-editorial text-xl font-semibold text-[#FAF8F4]">
                        {isHindi && st.titleHi ? st.titleHi : st.titleEn}
                      </h3>
                      {st.promoOfferText && (
                        <p className="text-xs font-bold text-[#D8B774]">{st.promoOfferText}</p>
                      )}
                      <p className="text-xs text-[#B7C4D8] leading-relaxed">
                        {isHindi && st.descriptionHi ? st.descriptionHi : st.descriptionEn}
                      </p>
                    </div>
                    <div className="pt-3 border-t border-white/12 flex items-center justify-between text-xs">
                      <span className="font-mono text-[11px] text-[#9FB0CC]">
                        {st.endDate ? `Valid till ${st.endDate}` : isHindi ? 'सक्रिय' : 'Active'}
                      </span>
                      <button
                        type="button"
                        onClick={() => triggerLogin()}
                        className="font-semibold text-[#D8B774] hover:text-white inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isHindi ? 'लाभ लें' : 'Claim'}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Active Trade Schemes */}
            {activeSchemes.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {activeSchemes.slice(0, 6).map((sch) => (
                  <div
                    key={sch.id}
                    className="p-6 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] hover:border-[var(--erp-gold)] transition flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.14em]">
                        <span className="text-[var(--erp-gold)]">{sch.type.replace(/_/g, ' ')}</span>
                        <span className="text-[var(--erp-teal)]">{isHindi ? 'सक्रिय' : 'Active'}</span>
                      </div>
                      <h3 className="font-editorial text-lg font-semibold text-[var(--erp-text)]">
                        {sch.title}
                      </h3>
                      <p className="text-xs text-[var(--erp-muted)] leading-relaxed">{sch.description}</p>
                    </div>
                    <div className="pt-3 border-t border-[var(--erp-border)] flex items-center justify-between text-xs text-[var(--erp-muted)]">
                      <span className="font-mono text-[11px]">
                        {sch.endDate ? `Valid till ${sch.endDate}` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => triggerLogin()}
                        className="font-semibold text-[var(--erp-text)] hover:text-[var(--erp-teal)] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>{isHindi ? 'लॉगिन करें' : 'Sign in'}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* J. ABOUT MONIKA INDUSTRIES */}
      {isSectionVisible('ABOUT') && (
        <section id="about" className="py-16 sm:py-22 bg-[var(--erp-surface)] border-b border-[var(--erp-border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6 space-y-5">
                <p className="mi-kicker">{isHindi ? 'हमारा परिचय' : 'ABOUT MONIKA INDUSTRIES'}</p>
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--erp-text)] leading-tight">
                  {cms.aboutTitle ||
                    (isHindi
                      ? 'मोनिका इंडस्ट्रीज — सोजत सिटी का विश्वसनीय वितरण एवं निर्माण केंद्र'
                      : 'Rooted in Sojat City, Built for Modern FMCG Trade')}
                </h2>
                <p className="text-sm sm:text-base text-[var(--erp-muted)] leading-relaxed">
                  {cms.aboutUsText ||
                    (isHindi
                      ? 'मोनिका इंडस्ट्रीज सोजत सिटी (राजस्थान) से प्रमुख FMCG ब्रांड्स के थोक वितरण और फूड-ग्रेड पेपर कप विनिर्माण में सक्रिय है। हमारा उद्देश्य रिटेल दुकानदारों को समयबद्ध आपूर्ति, स्पष्ट कार्टन पैकिंग और सरल डिजिटल ऑर्डरिंग अनुभव प्रदान करना है।'
                      : 'Operating from Sojat City, Rajasthan, Monika Industries combines multi-brand FMCG wholesale distribution with in-house disposable paper cup manufacturing. Our focus is transparent trade billing, organized warehouse dispatch, and dependable partner service.')}
                </p>

                {isSectionVisible('SERVICES') && cms.services && cms.services.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                    {cms.services.map((srv) => (
                      <div
                        key={srv.id}
                        className="p-4 rounded-xl bg-[var(--erp-bg)] border border-[var(--erp-border)] space-y-1"
                      >
                        {srv.badge && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--erp-gold)]">
                            {srv.badge}
                          </span>
                        )}
                        <h3 className="font-semibold text-sm text-[var(--erp-text)]">{srv.title}</h3>
                        <p className="text-xs text-[var(--erp-muted)]">{srv.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                {companySettings.gstNumber && (
                  <p className="text-xs font-mono text-[var(--erp-muted)] pt-2">
                    GSTIN: <span className="text-[var(--erp-text)] font-semibold">{companySettings.gstNumber}</span>
                  </p>
                )}
              </div>

              <div className="lg:col-span-6 space-y-4">
                <div className="rounded-2xl overflow-hidden border border-[var(--erp-border)] shadow-md">
                  <img
                    src={ERP_VISUALS.distributionHub}
                    alt={`${companyDisplayName} Distribution Hub`}
                    className="w-full aspect-[16/10] object-cover"
                    loading="lazy"
                  />
                </div>

                {(cms.galleryImages || []).length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(cms.galleryImages || []).slice(0, 3).map((g) => (
                      <div
                        key={g.id}
                        className="rounded-xl overflow-hidden border border-[var(--erp-border)] bg-[var(--erp-bg)]"
                      >
                        <img
                          src={g.imageUrl}
                          alt={g.title}
                          className="w-full h-24 object-cover"
                          loading="lazy"
                        />
                        <p className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--erp-text)] truncate">
                          {g.title}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Custom CMS Sections (if Admin configured) */}
            {(cms.customSections || []).filter((c) => c.visible).length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4">
                {(cms.customSections || [])
                  .filter((c) => c.visible)
                  .sort((a, b) => a.order - b.order)
                  .map((cs) => (
                    <div
                      key={cs.id}
                      className="p-6 rounded-2xl bg-[var(--erp-bg)] border border-[var(--erp-border)] space-y-2"
                    >
                      {cs.subtitle && (
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--erp-gold)]">
                          {cs.subtitle}
                        </p>
                      )}
                      <h3 className="font-editorial text-xl font-semibold text-[var(--erp-text)]">
                        {cs.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[var(--erp-muted)] leading-relaxed">{cs.body}</p>
                      {cs.ctaText && (
                        <button
                          type="button"
                          onClick={() => scrollToSection('contact')}
                          className="text-xs font-semibold text-[var(--erp-teal)] hover:underline inline-flex items-center gap-1 pt-1 cursor-pointer"
                        >
                          <span>{cs.ctaText}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* K. CONTACT & BUSINESS ENQUIRY SECTION */}
      {(contactIsPublished || cms.enquiryEnabled !== false) && (
        <section id="contact" className="py-16 sm:py-22 bg-[var(--erp-bg)] border-b border-[var(--erp-border)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Corporate Contact Directory */}
            {isSectionVisible('CONTACT') && contactIsPublished && (
              <div className="lg:col-span-5 space-y-6">
                <div className="space-y-2">
                  <p className="mi-kicker">{isHindi ? 'संपर्क एवं सहायता' : 'GET IN TOUCH'}</p>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[var(--erp-text)]">
                    {isHindi ? 'व्यापारिक संपर्क व सहायता केंद्र' : 'Corporate Contact & Trade Desk'}
                  </h2>
                  <p className="text-sm text-[var(--erp-muted)] leading-relaxed">
                    {isHindi
                      ? 'थोक वितरण, पेपर कप सप्लाई या रिटेलर अकाउंट सहायता के लिए हमारे कार्यालय से संपर्क करें।'
                      : 'Reach our office in Sojat City for wholesale inquiries, paper cup supply, or retailer account assistance.'}
                  </p>
                </div>

                <div className="space-y-4 text-sm">
                  <div className="p-4 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] flex items-start gap-3.5">
                    <MapPin className="w-4 h-4 text-[var(--erp-gold)] shrink-0 mt-1" />
                    <div className="space-y-1">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--erp-muted)]">
                        {isHindi ? 'कार्यालय पता' : 'Office Address'}
                      </p>
                      <p className="text-sm font-medium text-[var(--erp-text)]">{resolvedAddress}</p>
                      {(contactSettings.businessHours || contactSettings.businessHoursHi) && (
                        <p className="text-xs text-[var(--erp-muted)]">
                          {isHindi
                            ? contactSettings.businessHoursHi || contactSettings.businessHours
                            : contactSettings.businessHours}
                        </p>
                      )}
                      {contactSettings.googleMapsUrl && (
                        <a
                          href={contactSettings.googleMapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--erp-teal)] hover:underline pt-0.5"
                        >
                          <span>{isHindi ? 'मानचित्र पर देखें' : 'Open on Google Maps'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[var(--erp-muted)]">
                        <Phone className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                        <span>{isHindi ? 'संपर्क / सहायता' : 'Phone / Support'}</span>
                      </div>
                      <p className="text-sm font-semibold text-[var(--erp-text)] font-mono tabular-nums">
                        +91 {primaryPhone}
                      </p>
                      {companySettings.ownerName && (
                        <p className="text-[11px] text-[var(--erp-muted)]">{companySettings.ownerName}</p>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] space-y-1">
                      <div className="flex items-center gap-2 text-xs text-[var(--erp-muted)]">
                        <Building2 className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                        <span>{isHindi ? 'बिलिंग एवं WhatsApp' : 'Billing & WhatsApp'}</span>
                      </div>
                      <p className="text-sm font-semibold text-[var(--erp-text)] font-mono tabular-nums">
                        +91 {whatsappPhone || companySettings.billerPhone}
                      </p>
                      {companySettings.billerName && (
                        <p className="text-[11px] text-[var(--erp-muted)]">{companySettings.billerName}</p>
                      )}
                    </div>
                  </div>

                  {contactSettings.email && (
                    <div className="p-4 rounded-xl bg-[var(--erp-surface)] border border-[var(--erp-border)] flex items-center gap-3">
                      <Mail className="w-4 h-4 text-[var(--erp-gold)] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] uppercase tracking-wider text-[var(--erp-muted)] font-semibold">
                          {isHindi ? 'ईमेल' : 'Email'}
                        </p>
                        <p className="text-sm font-medium text-[var(--erp-text)] truncate">
                          {contactSettings.email}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Right Business Enquiry Form */}
            {cms.enquiryEnabled !== false && isSectionVisible('ENQUIRY') && (
              <div
                id="enquiry"
                className={
                  isSectionVisible('CONTACT') && contactIsPublished ? 'lg:col-span-7' : 'lg:col-span-12 max-w-3xl mx-auto w-full'
                }
              >
                <div className="rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)] p-6 sm:p-8 space-y-6">
                  <div className="space-y-1.5">
                    <p className="mi-kicker">{isHindi ? 'व्यापारिक पूछताछ' : 'BUSINESS ENQUIRY'}</p>
                    <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--erp-text)]">
                      {isHindi ? 'थोक ऑर्डर या डीलरशिप संदेश भेजें' : 'Send a Wholesale or Supply Enquiry'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--erp-muted)]">
                      {isHindi
                        ? 'अपनी दुकान का विवरण और आवश्यक उत्पाद लिखें — हमारी टीम आपसे संपर्क करेगी।'
                        : 'Share your shop details and product requirements for FMCG distribution or paper cups.'}
                    </p>
                  </div>

                  {enquirySuccess && (
                    <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{enquirySuccess}</span>
                    </div>
                  )}

                  {enquiryError && (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                      {enquiryError}
                    </div>
                  )}

                  <form onSubmit={handleEnquirySubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[var(--erp-text)]">
                        {isHindi ? 'आपका नाम *' : 'Full Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={isHindi ? 'पूरा नाम दर्ज करें' : 'Enter your name'}
                        value={enquiryForm.name}
                        onChange={(e) => setEnquiryForm((f) => ({ ...f, name: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:border-[var(--erp-teal)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[var(--erp-text)]">
                        {isHindi ? 'दुकान / प्रतिष्ठान का नाम' : 'Shop / Business Name'}
                      </label>
                      <input
                        type="text"
                        placeholder={isHindi ? 'दुकान या कंपनी का नाम' : 'Retail shop or firm name'}
                        value={enquiryForm.shopName}
                        onChange={(e) => setEnquiryForm((f) => ({ ...f, shopName: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:border-[var(--erp-teal)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[var(--erp-text)]">
                        {isHindi ? 'मोबाइल / WhatsApp नंबर *' : 'Phone / WhatsApp *'}
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="98XXXXXXXX"
                        value={enquiryForm.phone}
                        onChange={(e) => setEnquiryForm((f) => ({ ...f, phone: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:border-[var(--erp-teal)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-[var(--erp-text)]">
                        {isHindi ? 'शहर / गाँव' : 'City / Town'}
                      </label>
                      <input
                        type="text"
                        placeholder="Sojat City, Pali"
                        value={enquiryForm.city}
                        onChange={(e) => setEnquiryForm((f) => ({ ...f, city: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:border-[var(--erp-teal)]"
                      />
                    </div>

                    <div className="sm:col-span-2 space-y-1.5">
                      <label className="text-xs font-semibold text-[var(--erp-text)]">
                        {isHindi ? 'आवश्यक उत्पाद या संदेश *' : 'Requirements / Message *'}
                      </label>
                      <textarea
                        rows={3}
                        required
                        placeholder={
                          isHindi
                            ? 'वांछित ब्रांड, उत्पाद या पेपर कप की आवश्यकता लिखें...'
                            : 'Tell us about the brands, categories, or paper cup requirements...'
                        }
                        value={enquiryForm.message}
                        onChange={(e) => setEnquiryForm((f) => ({ ...f, message: e.target.value }))}
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-bg)] text-[var(--erp-text)] text-sm focus:outline-hidden focus:border-[var(--erp-teal)]"
                      />
                    </div>

                    <div className="sm:col-span-2 flex justify-end pt-1">
                      <button
                        type="submit"
                        disabled={enquirySending}
                        className="min-h-[44px] px-6 py-2.5 rounded-lg bg-[#0B1528] dark:bg-[#0D7A6F] hover:bg-[#16366B] dark:hover:bg-[#129486] text-[#FAF8F4] text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5 text-[#C8A258] dark:text-white" />
                        <span>
                          {enquirySending
                            ? isHindi
                              ? 'भेजा जा रहा है...'
                              : 'Submitting...'
                            : isHindi
                            ? 'पूछताछ भेजें'
                            : 'Submit Enquiry'}
                        </span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* L. STRUCTURED PREMIUM CORPORATE FOOTER */}
      {isSectionVisible('FOOTER') && (
        <footer className="bg-[#0B1528] text-[#C7D2E2]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10">
            {/* Brand Column */}
            <div className="lg:col-span-4 space-y-4">
              <div className="flex items-center gap-3">
                <img
                  src={cms.logoUrl || '/icon.svg'}
                  alt="Monika Industries"
                  className="w-10 h-10 rounded-xl border border-[#C8A258]/40 bg-[#0B1528]"
                />
                <div>
                  <span className="text-sm font-bold tracking-[0.08em] uppercase text-[#FAF8F4] block">
                    {companyDisplayName}
                  </span>
                  <span className="text-[11px] text-[#9FB0CC] block">
                    {companySettings.cityStatePin || 'Sojat City, Rajasthan'}
                  </span>
                </div>
              </div>
              <p className="text-xs text-[#9FB0CC] leading-relaxed max-w-sm">
                {isHindi
                  ? 'प्रमुख FMCG ब्रांड्स का अधिकृत थोक वितरण, पेपर कप उत्पादन एवं आधुनिक रिटेलर ऑर्डरिंग प्लेटफॉर्म।'
                  : 'Authorized multi-brand FMCG distribution, disposable paper cup manufacturing, and digital retailer ordering.'}
              </p>
              {companySettings.gstNumber && (
                <p className="text-[11px] font-mono text-[#D8B774]">GSTIN: {companySettings.gstNumber}</p>
              )}
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2 space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8A258]">
                {isHindi ? 'त्वरित लिंक' : 'Quick Links'}
              </h4>
              <ul className="space-y-2 text-xs">
                {navItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => scrollToSection(item.id)}
                      className="text-[#B7C4D8] hover:text-white transition cursor-pointer"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => triggerLogin()}
                    className="text-[#D8B774] hover:text-white font-semibold transition cursor-pointer"
                  >
                    {isHindi ? 'पार्टनर लॉगिन' : 'Partner Login'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Product Categories */}
            <div className="lg:col-span-3 space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8A258]">
                {isHindi ? 'उत्पाद श्रेणियां' : 'Product Categories'}
              </h4>
              <ul className="space-y-2 text-xs">
                {categoryShowcase.slice(0, 6).map((cat) => {
                  const copy = CATEGORY_COPY[cat.id];
                  const label = copy
                    ? isHindi
                      ? copy.hi
                      : copy.en
                    : cat.id.replace(/_/g, ' ');
                  return (
                    <li key={cat.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectCategory(cat.id)}
                        className="text-[#B7C4D8] hover:text-white transition cursor-pointer text-left"
                      >
                        {label}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Support & Contact */}
            <div className="lg:col-span-3 space-y-3">
              <h4 className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#C8A258]">
                {isHindi ? 'ग्राहक सहायता व संपर्क' : 'Customer Support'}
              </h4>
              <div className="space-y-2.5 text-xs text-[#B7C4D8]">
                {contactIsPublished && (
                  <>
                    <p className="flex items-center gap-2 font-mono text-[#FAF8F4]">
                      <Phone className="w-3.5 h-3.5 text-[#C8A258] shrink-0" />
                      <span>+91 {primaryPhone}</span>
                    </p>
                    {contactSettings.email && (
                      <p className="flex items-center gap-2 truncate">
                        <Mail className="w-3.5 h-3.5 text-[#C8A258] shrink-0" />
                        <span className="truncate">{contactSettings.email}</span>
                      </p>
                    )}
                    <p className="flex items-start gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#C8A258] shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{resolvedAddress}</span>
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Legal & Policy Bar */}
          <div className="border-t border-white/10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9FB0CC]">
              <span>
                {cms.footerText || `© ${new Date().getFullYear()} ${companyDisplayName}. All rights reserved.`}
              </span>
              <div className="flex flex-wrap items-center gap-4">
                {publicPolicies
                  .filter((p) => p.status === 'PUBLISHED' && p.visibleOnWebsite)
                  .map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      onClick={() => setActivePolicyModal(p)}
                      className="text-[#C7D2E2] hover:text-[#D8B774] transition cursor-pointer"
                    >
                      {isHindi ? p.titleHi : p.title}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </footer>
      )}

      {/* Policy Document Modal */}
      {activePolicyModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#091120]/75 backdrop-blur-xs p-4"
          onClick={() => setActivePolicyModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[var(--erp-surface)] border border-[var(--erp-border)] rounded-2xl shadow-2xl overflow-hidden text-xs mi-animate-in"
          >
            <div className="bg-[#0B1528] px-5 py-4 text-[#FAF8F4] flex items-center justify-between border-b border-[#C8A258]/20">
              <div>
                <h3 className="font-editorial text-lg font-semibold">
                  {isHindi ? activePolicyModal.titleHi : activePolicyModal.title}
                </h3>
                <p className="text-[11px] text-[#9FB0CC] font-mono">
                  Version {activePolicyModal.versionNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="p-1.5 rounded-lg text-[#9FB0CC] hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 max-h-[65vh] overflow-y-auto whitespace-pre-line text-[var(--erp-text)] leading-relaxed text-xs sm:text-sm">
              {isHindi
                ? activePolicyModal.contentHi || activePolicyModal.content
                : activePolicyModal.content}
            </div>
            <div className="p-4 border-t border-[var(--erp-border)] flex justify-end">
              <button
                type="button"
                onClick={() => setActivePolicyModal(null)}
                className="px-4 py-2 rounded-lg bg-[#0B1528] dark:bg-[#0D7A6F] text-white font-semibold cursor-pointer"
              >
                {isHindi ? 'बंद करें' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick View Product Modal */}
      <ProductDetailModal
        product={selectedProductForModal}
        isOpen={Boolean(selectedProductForModal)}
        onClose={() => setSelectedProductForModal(null)}
        onOpenLogin={() => triggerLogin()}
        isHindi={isHindi}
      />
    </div>
  );
};
