import React, { useState } from 'react';
import {
  Sparkles,
  Plus,
  Tag,
  Gift,
  Percent,
  Layers,
  Calendar,
  CheckCircle2,
  XCircle,
  X,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { PromoScheme, SchemeType, CustomerCategory } from '../../types';

interface SchemeManagerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SchemeManager: React.FC<SchemeManagerProps> = ({ isOpen, onClose }) => {
  const { schemes, products, createScheme, toggleSchemeStatus } = useApp();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedScheme, setSelectedScheme] = useState<PromoScheme | null>(null);

  // New Scheme Form State
  const [title, setTitle] = useState('');
  const [type, setType] = useState<SchemeType>('BUY_X_GET_Y');
  const [description, setDescription] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(products[0]?.id || '');
  const [buyQty, setBuyQty] = useState(10);
  const [freeQty, setFreeQty] = useState(1);
  const [targetCases, setTargetCases] = useState(50);
  const [targetGiftName, setTargetGiftName] = useState('Stainless Steel 3-Piece Cookware Set');
  const [categories, setCategories] = useState<CustomerCategory[]>(['RETAILER', 'WHOLESALER', 'SUPER_STOCKIST']);
  const [startDate, setStartDate] = useState('2026-09-01');
  const [endDate, setEndDate] = useState('2026-10-31');

  if (!isOpen) return null;

  const handleCategoryToggle = (cat: CustomerCategory) => {
    if (categories.includes(cat)) {
      if (categories.length > 1) {
        setCategories(categories.filter(c => c !== cat));
      }
    } else {
      setCategories([...categories, cat]);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;

    const chosenProd = products.find(p => p.id === selectedProduct);

    createScheme({
      title,
      type,
      description,
      productIds: [selectedProduct],
      buyQty: type === 'BUY_X_GET_Y' ? buyQty : undefined,
      freeQty: type === 'BUY_X_GET_Y' ? freeQty : undefined,
      freeProductId: type === 'BUY_X_GET_Y' ? selectedProduct : undefined,
      freeProductName: type === 'BUY_X_GET_Y' ? chosenProd?.name : undefined,
      targetCases: type === 'TARGET_GIFT' ? targetCases : undefined,
      targetGiftName: type === 'TARGET_GIFT' ? targetGiftName : undefined,
      eligibleCategories: categories,
      startDate,
      endDate,
      isActive: true,
    });

    setShowCreateModal(false);
    setTitle('');
    setDescription('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-4xl my-6 rounded-2xl bg-[var(--erp-surface)] text-[var(--erp-text)] shadow-2xl border border-[var(--erp-border)] overflow-hidden animate-in fade-in zoom-in duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--erp-border)] px-5 sm:px-6 py-4 bg-gradient-to-r from-[#142B3B] to-[#203F52] text-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 bg-[#E5B86B] text-[#142B3B] rounded-xl shadow-xs shrink-0">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-white truncate">
                व्यापार स्कीम प्रबंधन (Trade Schemes &amp; Offers)
              </h2>
              <p className="text-xs text-[#C8D8E2]">
                Multi-tier FMCG trade offers, target gifts &amp; promotional schemes
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="min-h-[40px] px-3.5 py-2 bg-[#13A89E] hover:bg-[#0F8C83] text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            >
              <Plus className="w-4 h-4" /> नई स्कीम जोड़ें
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Schemes List Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {schemes.map(sch => {
              const typeLabels: Record<SchemeType, { label: string; icon: any; color: string }> = {
                BUY_X_GET_Y: { label: 'बाय X गेट Y फ्री', icon: ShoppingBag, color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
                BUY_ONE_GET_ONE: { label: '1 पर 1 फ्री (BOGO)', icon: ShoppingBag, color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
                PERCENT_DISCOUNT: { label: 'प्रतिशत छूट (% Off)', icon: Percent, color: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
                FIXED_DISCOUNT: { label: 'सीधी ₹ छूट', icon: Tag, color: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300' },
                FLAT_SLAB_CASHBACK: { label: 'फ्लैट स्लैब डिस्काउंट', icon: Tag, color: 'bg-purple-500/15 text-purple-700 dark:text-purple-300' },
                QUANTITY_BASED: { label: 'मात्रा आधारित स्कीम', icon: Layers, color: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
                CARTON_BASED: { label: 'कार्टन स्लैब स्कीम', icon: Layers, color: 'bg-teal-500/15 text-teal-700 dark:text-teal-300' },
                COMBO_SCHEME: { label: 'कॉम्बो पैक ऑफर', icon: Sparkles, color: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
                COMPANY_WISE: { label: 'कंपनी स्पेशल स्कीम', icon: Tag, color: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
                CATEGORY_WISE: { label: 'श्रेणी अनुसार छूट', icon: Tag, color: 'bg-[var(--erp-surface-2)] text-[var(--erp-text)]' },
                RETAILER_SPECIAL: { label: 'दुकानदार स्पेशल', icon: Sparkles, color: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
                TARGET_GIFT: { label: 'टारगेट उपहार (Gift)', icon: Gift, color: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
                LIMITED_TIME: { label: 'सीमित समय फ्लैश', icon: Calendar, color: 'bg-rose-500/15 text-rose-700 dark:text-rose-300' },
                FESTIVAL_SCHEME: { label: 'त्योहार विशेष स्कीम', icon: Gift, color: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
              };
              const meta = typeLabels[sch.type] || typeLabels.BUY_X_GET_Y;
              const Icon = meta.icon;

              return (
                <div
                  key={sch.id}
                  className={`rounded-2xl border p-5 transition text-left flex flex-col justify-between ${
                    sch.isActive
                      ? 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] shadow-xs hover:border-[#13A89E]'
                      : 'border-[var(--erp-border)] bg-[var(--erp-surface-2)] opacity-65'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1.5 ${meta.color}`}>
                        <Icon className="w-3.5 h-3.5" />
                        {meta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => toggleSchemeStatus(sch.id)}
                        className={`text-xs px-2.5 py-1 rounded-full font-bold transition flex items-center gap-1 cursor-pointer ${
                          sch.isActive
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-rose-500/15 hover:text-rose-700 dark:hover:text-rose-300'
                            : 'bg-[var(--erp-surface)] text-[var(--erp-muted)] border border-[var(--erp-border)]'
                        }`}
                      >
                        {sch.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                        {sch.isActive ? 'सक्रिय (Active)' : 'निष्क्रिय (Inactive)'}
                      </button>
                    </div>

                    <h3 className="font-bold text-[var(--erp-text)] text-sm">{sch.title}</h3>
                    <p className="text-xs text-[var(--erp-muted)] mt-1.5 leading-relaxed">{sch.description}</p>

                    {/* Eligibility Badges */}
                    <div className="mt-3 pt-3 border-t border-[var(--erp-border)] flex flex-wrap gap-1.5 items-center">
                      <span className="text-[10px] font-semibold text-[var(--erp-muted)]">पात्रता:</span>
                      {sch.eligibleCategories.map(cat => (
                        <span
                          key={cat}
                          className="px-2 py-0.5 rounded-md bg-[var(--erp-surface)] border border-[var(--erp-border)] text-[var(--erp-text)] text-[10px] font-medium"
                        >
                          {cat === 'RETAILER' ? 'किराना/रिटेलर' : cat === 'WHOLESALER' ? 'होलसेलर' : 'सुपर स्टॉकिस्ट'}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-[var(--erp-border)] flex items-center justify-between text-xs text-[var(--erp-muted)]">
                    <span className="flex items-center gap-1 text-[11px]">
                      <Calendar className="w-3.5 h-3.5" />
                      वैधता: {sch.startDate} से {sch.endDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedScheme(sch)}
                      className="text-[#13A89E] font-bold hover:underline cursor-pointer"
                    >
                      विस्तार देखें →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Detailed Scheme Popup Modal */}
        {selectedScheme && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md bg-[var(--erp-surface)] text-[var(--erp-text)] rounded-2xl p-6 shadow-2xl border border-[var(--erp-border)] animate-in zoom-in-95">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-2">
                  <div className="p-2 bg-amber-500/15 text-amber-600 dark:text-amber-300 rounded-xl">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-[var(--erp-text)] text-base">{selectedScheme.title}</h4>
                    <p className="text-xs text-[var(--erp-muted)]">स्कीम ID: {selectedScheme.id}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedScheme(null)}
                  className="min-w-[36px] min-h-[36px] p-1 rounded-lg text-[var(--erp-muted)] hover:text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] flex items-center justify-center cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-3 text-xs text-[var(--erp-text)]">
                <div className="p-3 bg-[var(--erp-surface-2)] rounded-xl border border-[var(--erp-border)]">
                  <p className="font-semibold text-[var(--erp-text)] mb-1">स्कीम नियम व शर्तें:</p>
                  <p className="text-[var(--erp-muted)] leading-relaxed">{selectedScheme.description}</p>
                </div>

                {selectedScheme.type === 'BUY_X_GET_Y' && (
                  <div className="p-3 bg-emerald-500/12 rounded-xl border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 space-y-1">
                    <p className="font-bold">✨ मुफ्त उत्पाद नियम:</p>
                    <p>
                      प्रत्येक {selectedScheme.buyQty} यूनिट की खरीद पर{' '}
                      <strong>{selectedScheme.freeQty} यूनिट मुफ्त</strong> स्वतः बिल में जुड़ेगी।
                    </p>
                  </div>
                )}

                {selectedScheme.targetGiftName && (
                  <div className="p-3 bg-amber-500/12 rounded-xl border border-amber-500/30 text-amber-900 dark:text-amber-200 space-y-1">
                    <p className="font-bold">🎁 गिफ्ट रिवॉर्ड:</p>
                    <p>
                      {selectedScheme.targetCases} केस का टारगेट पूरा होने पर: <strong>{selectedScheme.targetGiftName}</strong>
                    </p>
                  </div>
                )}

                <div>
                  <p className="font-semibold text-[var(--erp-text)] mb-1">पात्र ग्राहक श्रेणियां:</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedScheme.eligibleCategories.map(cat => (
                      <span key={cat} className="px-2.5 py-1 bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] font-bold rounded-lg text-[11px]">
                        {cat}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedScheme(null)}
                  className="w-full min-h-[44px] py-2.5 bg-[#13A89E] hover:bg-[#0F8C83] text-white font-bold rounded-xl text-xs transition cursor-pointer"
                >
                  बंद करें (Close)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Create Scheme Modal */}
        {showCreateModal && (
          <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-xs">
            <div className="w-full max-w-lg bg-[var(--erp-surface)] text-[var(--erp-text)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden animate-in zoom-in-95">
              <div className="flex items-center justify-between border-b border-[var(--erp-border)] px-6 py-4 bg-[var(--erp-surface-2)]">
                <h3 className="font-bold text-[var(--erp-text)] text-base flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#13A89E]" />
                  नई व्यापार स्कीम बनाएं
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="min-w-[36px] min-h-[36px] p-1 rounded-lg text-[var(--erp-muted)] hover:text-[var(--erp-text)] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="p-6 space-y-4 text-xs">
                <div>
                  <label className="block font-bold text-[var(--erp-text)] uppercase tracking-wider mb-1">
                    स्कीम का नाम / शीर्षक
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    placeholder="उदा. 12 पे 1 फ्री - फॉर्च्यून तेल"
                    className="mi-input w-full"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[var(--erp-text)] uppercase tracking-wider mb-1">
                      स्कीम का प्रकार
                    </label>
                    <select
                      value={type}
                      onChange={e => setType(e.target.value as SchemeType)}
                      className="mi-input w-full"
                    >
                      <option value="BUY_X_GET_Y">बाय X गेट Y फ्री (Buy X Get Y)</option>
                      <option value="BUY_ONE_GET_ONE">1 पर 1 फ्री (BOGO)</option>
                      <option value="CARTON_BASED">कार्टन स्लैब स्कीम</option>
                      <option value="TARGET_GIFT">टारगेट गिफ्ट रिवॉर्ड</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-[var(--erp-text)] uppercase tracking-wider mb-1">
                      लागू उत्पाद
                    </label>
                    <select
                      value={selectedProduct}
                      onChange={e => setSelectedProduct(e.target.value)}
                      className="mi-input w-full"
                    >
                      {products.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(type === 'BUY_X_GET_Y' || type === 'BUY_ONE_GET_ONE' || type === 'CARTON_BASED') && (
                  <div className="grid grid-cols-2 gap-3 p-3 bg-emerald-500/10 rounded-xl border border-emerald-500/25">
                    <div>
                      <label className="block font-bold text-emerald-700 dark:text-emerald-300 mb-1">खरीद मात्रा</label>
                      <input
                        type="number"
                        min={1}
                        value={buyQty}
                        onChange={e => setBuyQty(Number(e.target.value))}
                        className="mi-input w-full"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-emerald-700 dark:text-emerald-300 mb-1">मुफ्त मात्रा</label>
                      <input
                        type="number"
                        min={1}
                        value={freeQty}
                        onChange={e => setFreeQty(Number(e.target.value))}
                        className="mi-input w-full"
                      />
                    </div>
                  </div>
                )}

                {type === 'TARGET_GIFT' && (
                  <div className="grid grid-cols-2 gap-3 p-3 bg-amber-500/10 rounded-xl border border-amber-500/25">
                    <div>
                      <label className="block font-bold text-amber-800 dark:text-amber-300 mb-1">टारगेट केस संख्या</label>
                      <input
                        type="number"
                        min={1}
                        value={targetCases}
                        onChange={e => setTargetCases(Number(e.target.value))}
                        className="mi-input w-full"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-amber-800 dark:text-amber-300 mb-1">उपहार का नाम</label>
                      <input
                        type="text"
                        value={targetGiftName}
                        onChange={e => setTargetGiftName(e.target.value)}
                        className="mi-input w-full"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-bold text-[var(--erp-text)] uppercase tracking-wider mb-1">
                    स्कीम विवरण
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="स्कीम का संक्षिप्त विवरण लिखें..."
                    className="mi-input w-full"
                  />
                </div>

                <div>
                  <label className="block font-bold text-[var(--erp-text)] uppercase tracking-wider mb-1">
                    पात्र ग्राहक श्रेणियां
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {(['RETAILER', 'WHOLESALER', 'SUPER_STOCKIST'] as CustomerCategory[]).map(cat => {
                      const isSelected = categories.includes(cat);
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => handleCategoryToggle(cat)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                            isSelected
                              ? 'bg-[#13A89E] text-white border-[#13A89E]'
                              : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]'
                          }`}
                        >
                          {cat === 'RETAILER' ? 'किराना / रिटेलर' : cat === 'WHOLESALER' ? 'होलसेलर' : 'सुपर स्टॉकिस्ट'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--erp-border)] flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="mi-btn-outline px-4 py-2 text-xs"
                  >
                    रद्द करें
                  </button>
                  <button
                    type="submit"
                    className="mi-btn-primary px-5 py-2 text-xs"
                  >
                    स्कीम प्रकाशित करें
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
