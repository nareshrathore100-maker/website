import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  Edit,
  Trash2,
  X,
  Save,
  AlertTriangle,
  ToggleLeft,
  ToggleRight,
  CheckCircle2,
  XCircle,
  Globe,
  Image as ImageIcon,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PromoScheme, SchemeStackMode, SchemeType } from '../../types';

const SCHEME_TYPE_OPTIONS: { value: SchemeType; label: string }[] = [
  { value: 'BUY_X_GET_Y', label: 'BUY_X_GET_Y (X खरीद पर Y फ्री)' },
  { value: 'BUY_ONE_GET_ONE', label: 'BUY_ONE_GET_ONE (1 पर 1 फ्री)' },
  { value: 'QUANTITY_BASED', label: 'QUANTITY_BASED (मात्रा आधारित स्कीम)' },
  { value: 'CARTON_BASED', label: 'CARTON_BASED (पेटी/कार्टन स्लैब)' },
  { value: 'COMBO_SCHEME', label: 'COMBO_SCHEME (कॉम्बो पैक ऑफर)' },
  { value: 'COMPANY_WISE', label: 'COMPANY_WISE (कंपनी/ब्रांड स्कीम)' },
  { value: 'CATEGORY_WISE', label: 'CATEGORY_WISE (कैटेगरी ऑफर)' },
  { value: 'RETAILER_SPECIAL', label: 'RETAILER_SPECIAL (दुकानदार स्पेशल)' },
  { value: 'TARGET_GIFT', label: 'TARGET_GIFT (टारगेट इनाम/गिफ्ट)' },
  { value: 'LIMITED_TIME', label: 'LIMITED_TIME (सीमित समय फ्लैश)' },
  { value: 'FESTIVAL_SCHEME', label: 'FESTIVAL_SCHEME (त्योहार विशेष स्कीम)' },
];

export const AdminSchemesTab: React.FC = () => {
  const {
    schemes,
    products,
    schemeTemplates,
    websiteBanners,
    addScheme,
    updateScheme,
    deleteScheme,
    toggleSchemeStatus,
    reviewSchemeTemplate,
    reviewWebsiteBanner,
  } = useApp();

  const [activeSubView, setActiveSubView] = useState<'OPERATIONAL' | 'DESIGN_APPROVALS'>('OPERATIONAL');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingScheme, setEditingScheme] = useState<PromoScheme | null>(null);
  const [deleteTargetScheme, setDeleteTargetScheme] = useState<PromoScheme | null>(null);
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  const companyOptions = Array.from(new Set(products.map(p => p.company).filter(Boolean))) as string[];

  const [formData, setFormData] = useState({
    title: '',
    type: 'BUY_X_GET_Y' as SchemeType,
    description: '',
    company: '',
    buyQty: 10,
    freeQty: 1,
    freeProductName: 'Fortune Kachi Ghani 1L Pouch',
    minQty: 1,
    maxQty: 0,
    qtyBasis: 'CARTON' as 'CARTON' | 'PIECE',
    targetGiftName: '',
    stackMode: 'BEST_ONLY' as SchemeStackMode,
    showBenefitToRetailer: true,
    startDate: new Date().toISOString().split('T')[0],
    endDate: '2026-12-31',
    isActive: true,
  });

  const openAddModal = () => {
    setFormData({
      title: '',
      type: 'BUY_X_GET_Y',
      description: '',
      company: '',
      buyQty: 10,
      freeQty: 1,
      freeProductName: 'Fortune Kachi Ghani 1L Pouch',
      minQty: 1,
      maxQty: 0,
      qtyBasis: 'CARTON',
      targetGiftName: '',
      stackMode: 'BEST_ONLY',
      showBenefitToRetailer: true,
      startDate: new Date().toISOString().split('T')[0],
      endDate: '2026-12-31',
      isActive: true,
    });
    setShowAddModal(true);
  };

  const openEditModal = (s: PromoScheme) => {
    setEditingScheme(s);
    setFormData({
      title: s.title,
      type: s.type,
      description: s.description,
      company: s.company || '',
      buyQty: s.buyQty || 0,
      freeQty: s.freeQty || 0,
      freeProductName: s.freeProductName || '',
      minQty: s.minQty || 0,
      maxQty: s.maxQty || 0,
      qtyBasis: s.qtyBasis || 'CARTON',
      targetGiftName: s.targetGiftName || '',
      stackMode: s.stackMode || 'BEST_ONLY',
      showBenefitToRetailer: s.showBenefitToRetailer ?? true,
      startDate: s.startDate,
      endDate: s.endDate,
      isActive: s.isActive,
    });
  };

  const buildSchemePayload = () => ({
    title: formData.title.trim(),
    type: formData.type,
    description: formData.description.trim(),
    company: formData.company.trim() || undefined,
    buyQty: Number(formData.buyQty) || undefined,
    freeQty: Number(formData.freeQty) || undefined,
    freeProductName: formData.freeProductName ? formData.freeProductName.trim() : undefined,
    minQty: Number(formData.minQty) || undefined,
    maxQty: Number(formData.maxQty) || undefined,
    qtyBasis: formData.qtyBasis,
    targetGiftName: formData.targetGiftName.trim() || undefined,
    stackMode: formData.stackMode,
    showBenefitToRetailer: formData.showBenefitToRetailer,
    eligibleCategories: ['RETAILER', 'WHOLESALER', 'SUPER_STOCKIST'] as PromoScheme['eligibleCategories'],
    startDate: formData.startDate,
    endDate: formData.endDate,
    isActive: formData.isActive,
  });

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    await addScheme(buildSchemePayload());
    setShowAddModal(false);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingScheme) return;
    await updateScheme(editingScheme.id, buildSchemePayload());
    setEditingScheme(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargetScheme) return;
    await deleteScheme(deleteTargetScheme.id);
    setDeleteTargetScheme(null);
  };

  const pendingTemplatesCount = schemeTemplates.filter((s) => s.status === 'PENDING_APPROVAL').length;
  const pendingBannersCount = websiteBanners.filter((b) => b.approvalStatus === 'PENDING_APPROVAL').length;

  const renderSchemeFormFields = (isEdit: boolean) => (
    <>
      <div>
        <label className="block font-bold text-slate-700 mb-1">स्कीम का शीर्षक (Title) *</label>
        <input
          type="text"
          required
          placeholder="उदा. फॉर्च्यून 10 पेटी पर 1 पाउच पेटी मुफ्त"
          value={formData.title}
          onChange={e => setFormData(prev => ({ ...prev, title: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-900"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">स्कीम प्रकार (Quantity & Gift Offers)</label>
          <select
            value={formData.type}
            onChange={e => setFormData(prev => ({ ...prev, type: e.target.value as SchemeType }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-bold bg-white"
          >
            {SCHEME_TYPE_OPTIONS.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">कंपनी / ब्रांड (Optional)</label>
          <input
            type="text"
            list="scheme-companies"
            placeholder="सभी कंपनियाँ या चुनें..."
            value={formData.company}
            onChange={e => setFormData(prev => ({ ...prev, company: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 font-semibold"
          />
          <datalist id="scheme-companies">
            {companyOptions.map(c => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>

      <div>
        <label className="block font-bold text-slate-700 mb-1">विवरण (Description) *</label>
        <textarea
          rows={2}
          required
          placeholder="उदा. 10 पेटी खरीदने पर 1 पाउच मुफ्त दिया जाएगा..."
          value={formData.description}
          onChange={e => setFormData(prev => ({ ...prev, description: e.target.value }))}
          className="w-full px-3 py-2 rounded-xl border border-slate-300"
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <label className="block font-bold text-slate-700 mb-1">Buy Qty</label>
          <input
            type="number"
            value={formData.buyQty}
            onChange={e => setFormData(prev => ({ ...prev, buyQty: Number(e.target.value) || 0 }))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono font-bold"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Free Qty</label>
          <input
            type="number"
            value={formData.freeQty}
            onChange={e => setFormData(prev => ({ ...prev, freeQty: Number(e.target.value) || 0 }))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono font-bold"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Min Qty</label>
          <input
            type="number"
            value={formData.minQty}
            onChange={e => setFormData(prev => ({ ...prev, minQty: Number(e.target.value) || 0 }))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">Max Qty</label>
          <input
            type="number"
            value={formData.maxQty}
            onChange={e => setFormData(prev => ({ ...prev, maxQty: Number(e.target.value) || 0 }))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 font-mono"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">आधार (Basis)</label>
          <select
            value={formData.qtyBasis}
            onChange={e => setFormData(prev => ({ ...prev, qtyBasis: e.target.value as 'CARTON' | 'PIECE' }))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
          >
            <option value="CARTON">CARTON</option>
            <option value="PIECE">PIECE</option>
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">Stack Mode</label>
          <select
            value={formData.stackMode}
            onChange={e => setFormData(prev => ({ ...prev, stackMode: e.target.value as SchemeStackMode }))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
          >
            <option value="BEST_ONLY">BEST_ONLY</option>
            <option value="STACKABLE">STACKABLE</option>
            <option value="HIGHEST_BENEFIT">HIGHEST_BENEFIT</option>
            <option value="PRIORITY">PRIORITY</option>
          </select>
        </div>

        <div>
          <label className="block font-bold text-slate-700 mb-1">सक्रिय स्थिति</label>
          <select
            value={formData.isActive ? 'YES' : 'NO'}
            onChange={e => setFormData(prev => ({ ...prev, isActive: e.target.value === 'YES' }))}
            className="w-full px-2.5 py-2 rounded-xl border border-slate-300 bg-white font-bold"
          >
            <option value="YES">सक्रिय (Active)</option>
            <option value="NO">निष्क्रिय (Inactive)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-bold text-slate-700 mb-1">मुफ्त आइटम का नाम (Free Item Name)</label>
          <input
            type="text"
            placeholder="उदा. Fortune Kachi Ghani 1L Pouch"
            value={formData.freeProductName}
            onChange={e => setFormData(prev => ({ ...prev, freeProductName: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">गिफ्ट / रिवॉर्ड (Optional)</label>
          <input
            type="text"
            placeholder="उदा. Stainless Steel Cookware"
            value={formData.targetGiftName}
            onChange={e => setFormData(prev => ({ ...prev, targetGiftName: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 items-end">
        <div>
          <label className="block font-bold text-slate-700 mb-1">प्रारंभ दिनांक</label>
          <input
            type="date"
            value={formData.startDate}
            onChange={e => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>
        <div>
          <label className="block font-bold text-slate-700 mb-1">समाप्ति दिनांक</label>
          <input
            type="date"
            value={formData.endDate}
            onChange={e => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
            className="w-full px-3 py-2 rounded-xl border border-slate-300"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer pt-1">
        <input
          type="checkbox"
          checked={formData.showBenefitToRetailer}
          onChange={e => setFormData(prev => ({ ...prev, showBenefitToRetailer: e.target.checked }))}
          className="rounded border-slate-300"
        />
        <span>दुकानदार को ऑफर लाभ दिखाएं (Show Benefit to Retailer)</span>
      </label>

      <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => (isEdit ? setEditingScheme(null) : setShowAddModal(false))}
          className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
        >
          रद्द करें
        </button>
        <button
          type="submit"
          className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black shadow-xs transition flex items-center gap-1.5 cursor-pointer"
        >
          {isEdit ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{isEdit ? 'अपडेट सुरक्षित करें' : 'स्कीम सुरक्षित करें'}</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <span>व्यापार स्कीम्स व डिज़ाइन मैनेजर अप्रूवल हब (Schemes & Design Approvals)</span>
          </h3>
          <p className="text-xs text-slate-500">
            Buy-X-Get-Y, कार्टन स्लैब, गिफ्ट स्कीम तथा डिज़ाइन मैनेजर द्वारा भेजे गए विज़ुअल स्कीम टेम्पलेट व बैनर की समीक्षा करें
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveSubView('OPERATIONAL')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                activeSubView === 'OPERATIONAL' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Operational Schemes ({schemes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveSubView('DESIGN_APPROVALS')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer ${
                activeSubView === 'DESIGN_APPROVALS' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-600'
              }`}
            >
              Design Templates & Banners ({pendingTemplatesCount + pendingBannersCount} Pending)
            </button>
          </div>
          {activeSubView === 'OPERATIONAL' && (
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ नई स्कीम</span>
            </button>
          )}
        </div>
      </div>

      {reviewMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
          {reviewMsg}
        </div>
      )}

      {activeSubView === 'OPERATIONAL' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {schemes.map(s => (
            <div
              key={s.id}
              className={`p-5 rounded-2xl border text-xs space-y-3 transition ${
                s.isActive ? 'bg-amber-50/40 border-amber-200' : 'bg-slate-50 border-slate-200 opacity-75'
              }`}
            >
              <div className="flex justify-between items-start gap-2">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-200 text-amber-900">
                      {s.type.replace(/_/g, ' ')}
                    </span>
                    {s.company && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                        {s.company}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm mt-1.5">{s.title}</h4>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleSchemeStatus(s.id)}
                    className="p-1 rounded-lg hover:bg-white text-slate-600 transition cursor-pointer"
                    title={s.isActive ? 'सक्रिय है' : 'निष्क्रिय है'}
                  >
                    {s.isActive ? (
                      <ToggleRight className="w-6 h-6 text-emerald-600" />
                    ) : (
                      <ToggleLeft className="w-6 h-6 text-slate-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(s)}
                    className="p-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer"
                    title="एडिट करें"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetScheme(s)}
                    className="p-1.5 rounded-lg bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="हटाएं"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="text-slate-600 leading-relaxed">{s.description}</p>

              <div className="p-2.5 rounded-xl bg-white border border-amber-200/60 font-mono space-y-1 text-[11px]">
                {s.buyQty && s.freeQty ? (
                  <div className="text-amber-800 font-bold">
                    खरीदे: {s.buyQty} {s.qtyBasis || ''} · फ्री: {s.freeQty}x {s.freeProductName}
                  </div>
                ) : null}
                {s.targetGiftName && (
                  <div className="text-emerald-700 font-bold">गिफ्ट: {s.targetGiftName}</div>
                )}
                <div className="text-slate-500 text-[10px]">
                  Stack: {s.stackMode || 'BEST_ONLY'} · Qty/Gift Based (All rates billed in BUSY 21)
                </div>
              </div>

              <div className="flex justify-between items-center text-[11px] text-slate-400 pt-1">
                <span>वैध: {s.startDate} → {s.endDate}</span>
                <span className={`font-bold ${s.isActive ? 'text-emerald-700' : 'text-slate-400'}`}>
                  {s.isActive ? 'सक्रिय' : 'निष्क्रिय'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {activeSubView === 'DESIGN_APPROVALS' && (
        <div className="space-y-6 text-xs">
          {/* Section A: Design Manager Scheme Templates */}
          <div className="space-y-3">
            <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              <span>Design Manager Scheme Templates ({schemeTemplates.length})</span>
            </h4>
            {schemeTemplates.length === 0 ? (
              <div className="p-6 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                कोई विज़ुअल स्कीम टेम्पलेट नहीं मिला।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {schemeTemplates.map(tpl => (
                  <div key={tpl.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-indigo-700">
                          {tpl.templateKey} · {tpl.targetMode}
                        </span>
                        <h5 className="font-bold text-slate-900 text-sm">{tpl.titleEn}</h5>
                        {tpl.titleHi && <p className="text-[11px] text-slate-500">{tpl.titleHi}</p>}
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          tpl.status === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : tpl.status === 'PENDING_APPROVAL'
                            ? 'bg-amber-100 text-amber-900'
                            : tpl.status === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {tpl.status}
                      </span>
                    </div>
                    <p className="text-slate-600">{tpl.descriptionEn}</p>
                    {(tpl.promoOfferText || tpl.displayMrpText) && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-700">
                        <span className="font-bold text-indigo-700">Creative Promo Display Only:</span>{' '}
                        {tpl.promoOfferText} {tpl.displayMrpText ? `· ${tpl.displayMrpText}` : ''}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-500 font-mono">
                      Seen: {tpl.seenCount || 0} · Read: {tpl.readCount || 0} · Click: {tpl.clickCount || 0} · Website: {tpl.publishToWebsite ? 'YES' : 'NO'}
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewSchemeTemplate(tpl.id, { action: 'PUBLISH', publishToWebsite: true });
                          setReviewMsg(r.success ? `${tpl.titleEn} Published Live!` : r.error || 'Error');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" /> Approve & Publish
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewSchemeTemplate(tpl.id, { action: 'APPROVE' });
                          setReviewMsg(r.success ? `${tpl.titleEn} Approved` : r.error || 'Error');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      {tpl.status === 'PUBLISHED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await reviewSchemeTemplate(tpl.id, { action: 'UNPUBLISH' });
                            setReviewMsg(r.success ? `${tpl.titleEn} Unpublished` : r.error || 'Error');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-bold cursor-pointer"
                        >
                          Unpublish
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewSchemeTemplate(tpl.id, { action: 'REJECT', reviewNote: 'Rejected by Admin' });
                          setReviewMsg(r.success ? `${tpl.titleEn} Rejected` : r.error || 'Error');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section B: Website Promotional Banners */}
          <div className="space-y-3 border-t border-slate-200 pt-4">
            <h4 className="font-black text-slate-900 text-sm flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-amber-600" />
              <span>Website Promotional Banners ({websiteBanners.length})</span>
            </h4>
            {websiteBanners.length === 0 ? (
              <div className="p-6 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                कोई वेबसाइट बैनर नहीं मिला।
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {websiteBanners.map(b => (
                  <div key={b.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <div>
                        <span className="font-mono text-[10px] font-bold text-slate-500">{b.placement}</span>
                        <h5 className="font-bold text-slate-900 text-sm">{b.titleEn}</h5>
                        {b.subtitleEn && <p className="text-[11px] text-slate-600">{b.subtitleEn}</p>}
                      </div>
                      <span className="px-2 py-0.5 rounded bg-slate-200 font-bold text-[10px]">{b.approvalStatus}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewWebsiteBanner(b.id, 'PUBLISH');
                          setReviewMsg(r.success ? `Banner "${b.titleEn}" Published Live!` : r.error || 'Error');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Publish Live
                      </button>
                      {b.approvalStatus === 'PUBLISHED' && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await reviewWebsiteBanner(b.id, 'UNPUBLISH');
                            setReviewMsg(r.success ? `Banner "${b.titleEn}" Unpublished` : r.error || 'Error');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 font-bold cursor-pointer"
                        >
                          Unpublish
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const r = await reviewWebsiteBanner(b.id, 'REJECT', 'Rejected by Admin');
                          setReviewMsg(r.success ? `Banner "${b.titleEn}" Rejected` : r.error || 'Error');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-rose-100 text-rose-700 font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm">नई व्यापार स्कीम जोड़ें (Add Trade Scheme)</h3>
              </div>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveNew} className="p-6 space-y-3.5 text-xs">
              {renderSchemeFormFields(false)}
            </form>
          </div>
        </div>
      )}

      {editingScheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
              <div className="flex items-center gap-2">
                <Edit className="w-5 h-5 text-amber-400" />
                <h3 className="font-bold text-sm">स्कीम संपादित करें (Edit Scheme)</h3>
              </div>
              <button type="button" onClick={() => setEditingScheme(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-6 space-y-3.5 text-xs">
              {renderSchemeFormFields(true)}
            </form>
          </div>
        </div>
      )}

      {deleteTargetScheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertTriangle className="w-6 h-6" />
              <h3 className="font-bold text-base text-slate-900">स्कीम हटाने की पुष्टि</h3>
            </div>
            <p className="text-xs text-slate-600">
              क्या आप सचमुच व्यापार स्कीम <strong>"{deleteTargetScheme.title}"</strong> को हटाना चाहते हैं?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargetScheme(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs hover:bg-slate-50 cursor-pointer"
              >
                रद्द करें
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs cursor-pointer"
              >
                हाँ, स्कीम हटाएं
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
