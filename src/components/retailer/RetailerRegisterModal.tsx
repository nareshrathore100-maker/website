import React, { useEffect, useMemo, useState } from 'react';
import {
  Store,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  Search,
  MapPin,
  Camera,
  Upload,
  FileText,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { CustomerCategory, KycDocType } from '../../types';

interface RetailerRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHOP_TYPES = [
  'Retail Kirana Store',
  'General Store',
  'Super Market / Mini Mart',
  'Wholesale Trader',
  'Dairy / Sweet Shop',
  'Hotel / Catering / Bakery',
  'Other Retail Shop',
];

const KYC_UPLOAD_SLOTS: Array<{
  docType: KycDocType;
  label: string;
  requiredHint: string;
  allowPdf: boolean;
  allowCamera: boolean;
}> = [
  { docType: 'SHOP_PHOTO', label: 'Shop Photo (दुकान फोटो)', requiredHint: 'Recommended', allowPdf: false, allowCamera: true },
  { docType: 'OWNER_PHOTO', label: 'Shopkeeper Photo (मालिक फोटो)', requiredHint: 'Recommended', allowPdf: false, allowCamera: true },
  { docType: 'AADHAAR_FRONT', label: 'Aadhaar Front (आधार आगे)', requiredHint: 'Recommended', allowPdf: true, allowCamera: true },
  { docType: 'AADHAAR_BACK', label: 'Aadhaar Back (आधार पीछे)', requiredHint: 'Recommended', allowPdf: true, allowCamera: true },
  { docType: 'PAN_CARD', label: 'PAN Card (पैन कार्ड)', requiredHint: 'Recommended', allowPdf: true, allowCamera: true },
  { docType: 'GST_CERTIFICATE', label: 'GST Certificate', requiredHint: 'Optional', allowPdf: true, allowCamera: false },
];

export const RetailerRegisterModal: React.FC<RetailerRegisterModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { publicVillages, villages, registerShopkeeper, reuploadPublicKycDocs, language } = useApp();
  const isHindi = language === 'hi';

  const [mode, setMode] = useState<'REGISTER' | 'REUPLOAD'>('REGISTER');
  const [fetchedVillages, setFetchedVillages] = useState<
    Array<{ id: string; villageCode?: string; name: string; hindiName?: string; tehsil?: string; district?: string; pincode?: string }>
  >([]);

  useEffect(() => {
    if (!isOpen) return;
    if (publicVillages.length === 0 && villages.length === 0) {
      fetch('/api/public/villages')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.villages) setFetchedVillages(data.villages);
        })
        .catch(() => {});
    }
  }, [isOpen, publicVillages.length, villages.length]);

  const masterVillages = useMemo(() => {
    if (villages.length > 0) {
      return villages
        .filter((v) => v.isActive !== false)
        .map((v) => ({
          id: v.id,
          villageCode: v.villageCode,
          name: v.name,
          hindiName: v.hindiName,
          tehsil: v.tehsil,
          district: v.district,
          pincode: v.pincode,
        }));
    }
    return publicVillages.length > 0 ? publicVillages : fetchedVillages;
  }, [villages, publicVillages, fetchedVillages]);

  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [district, setDistrict] = useState('');
  const [tehsil, setTehsil] = useState('');
  const [villageId, setVillageId] = useState('');
  const [villageSearch, setVillageSearch] = useState('');
  const [villageDropdownOpen, setVillageDropdownOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [businessType, setBusinessType] = useState('Retail Kirana Store');
  const [category, setCategory] = useState<CustomerCategory>('RETAILER');
  const [gstNumber, setGstNumber] = useState('');
  const [panCard, setPanCard] = useState('');
  const [aadharCard, setAadharCard] = useState('');
  const [remarks, setRemarks] = useState('');
  const [kycConsentGiven, setKycConsentGiven] = useState(false);

  const [kycFiles, setKycFiles] = useState<
    Partial<Record<KycDocType, { dataUrl: string; originalName: string; mimeType: string }>>
  >({});

  // Reupload Missing KYC state
  const [reuploadPhone, setReuploadPhone] = useState('');
  const [reuploadCode, setReuploadCode] = useState('');
  const [reuploadDoneMsg, setReuploadDoneMsg] = useState<string | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  const selectedVillage = useMemo(
    () => masterVillages.find((v) => v.id === villageId) || null,
    [masterVillages, villageId]
  );

  const filteredVillages = useMemo(() => {
    const q = villageSearch.trim().toLowerCase();
    if (!q) return masterVillages;
    return masterVillages.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.hindiName || '').toLowerCase().includes(q) ||
        (v.tehsil || '').toLowerCase().includes(q) ||
        (v.district || '').toLowerCase().includes(q) ||
        (v.pincode || '').includes(q) ||
        (v.villageCode || '').toLowerCase().includes(q)
    );
  }, [masterVillages, villageSearch]);

  if (!isOpen) return null;

  const handleSelectVillage = (v: (typeof masterVillages)[number]) => {
    setVillageId(v.id);
    setVillageSearch(v.name);
    setVillageDropdownOpen(false);
    if (v.district) setDistrict(v.district);
    if (v.tehsil) setTehsil(v.tehsil);
    if (v.pincode && /^\d{6}$/.test(v.pincode)) setPincode(v.pincode);
  };

  const handleKycFilePick = (
    docType: KycDocType,
    e: React.ChangeEvent<HTMLInputElement>,
    allowPdf: boolean
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError(`${docType}: फाइल का आकार अधिकतम 5 MB होना चाहिए।`);
      return;
    }
    const mime = file.type.toLowerCase();
    const validImage = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(mime);
    const validPdf = allowPdf && mime === 'application/pdf';
    if (!validImage && !validPdf) {
      setError(`${docType}: केवल PNG, JPG, WEBP${allowPdf ? ' या PDF' : ''} फाइल ही मान्य है।`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setError(null);
        setKycFiles((prev) => ({
          ...prev,
          [docType]: {
            dataUrl: reader.result as string,
            originalName: file.name,
            mimeType: mime,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const removeKycFile = (docType: KycDocType) => {
    setKycFiles((prev) => {
      const next = { ...prev };
      delete next[docType];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const cleanAlt = alternatePhone.replace(/\D/g, '').slice(-10);
    const cleanPin = pincode.replace(/\D/g, '').slice(0, 6);
    const cleanEmail = email.trim().toLowerCase();
    const cleanPan = panCard.trim().toUpperCase();

    if (!shopName.trim() || !ownerName.trim() || cleanPhone.length < 10 || !address.trim()) {
      setError(
        isHindi
          ? 'दुकान का नाम, मालिक का नाम, 10 अंकों का मोबाइल नंबर और पूरा पता अनिवार्य है।'
          : 'Shop Name, Shopkeeper Name, 10-digit Mobile Number, and Full Address are required.'
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(
        isHindi
          ? 'कृपया मान्य Email Address दर्ज करें (वेलकम ईमेल व पासवर्ड सेटअप के लिए अनिवार्य)।'
          : 'Valid Email Address is mandatory for approval Welcome Email & password setup.'
      );
      return;
    }
    if (cleanPan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan)) {
      setError('कृपया मान्य PAN Number दर्ज करें (उदा. ABCDE1234F)।');
      return;
    }
    if (!selectedVillage) {
      setError(
        isHindi
          ? 'कृपया Village Master सूची से गाँव चुनें। मैनुअल गाँव टाइप करना मान्य नहीं है।'
          : 'Please select a valid Village from the Village Master dropdown.'
      );
      return;
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      setError(isHindi ? 'कृपया मान्य 6 अंकों का PIN Code दर्ज करें।' : 'Please enter a valid 6-digit PIN Code.');
      return;
    }

    const uploadedCount = Object.keys(kycFiles).length;
    if (uploadedCount > 0 && !kycConsentGiven) {
      setError(
        isHindi
          ? 'KYC दस्तावेज अपलोड करने के लिए नीचे दिया गया KYC सहमति (Consent) चेकबॉक्स चुनें।'
          : 'Please check the KYC & Privacy Consent box before submitting KYC documents.'
      );
      return;
    }

    setLoading(true);
    const res = await registerShopkeeper({
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      phone: cleanPhone,
      whatsappNumber: cleanPhone,
      alternatePhone: cleanAlt.length >= 10 ? cleanAlt : undefined,
      email: cleanEmail,
      address: address.trim(),
      district: district.trim() || selectedVillage.district || undefined,
      tehsil: tehsil.trim() || selectedVillage.tehsil || undefined,
      villageId: selectedVillage.id,
      village: selectedVillage.name,
      pincode: cleanPin,
      businessType,
      category,
      photoUrl: kycFiles.SHOP_PHOTO?.dataUrl,
      gstNumber: gstNumber.trim().toUpperCase() || undefined,
      panCard: cleanPan || undefined,
      aadharCard: aadharCard.replace(/\s+/g, '') || undefined,
      remarks: remarks.trim() || undefined,
      kycConsentGiven,
      kycFiles,
      beatId: '',
      creditLimit: 0,
      paymentType: 'CASH',
      creditFacilityEnabled: false,
      lat: 27.56,
      lng: 80.68,
      registrationSource: 'SELF_WEB',
    });
    setLoading(false);

    if (!res.success) {
      setError(res.error || 'Registration failed');
      return;
    }
    setSubmittedCode(res.retailerCode || 'PENDING');
  };

  const handleReuploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setReuploadDoneMsg(null);
    const docsArray = Object.entries(kycFiles)
      .filter(([, v]) => Boolean(v?.dataUrl))
      .map(([docType, v]) => ({
        docType: docType as KycDocType,
        dataUrl: v!.dataUrl,
        originalName: v!.originalName,
      }));
    if (docsArray.length === 0) {
      setError('कृपया कम से कम 1 KYC दस्तावेज चुनें।');
      return;
    }
    setLoading(true);
    const res = await reuploadPublicKycDocs({
      phone: reuploadPhone.replace(/\D/g, '').slice(-10),
      retailerCode: reuploadCode.trim().toUpperCase(),
      documents: docsArray,
    });
    setLoading(false);
    if (!res.success) {
      setError(res.error || 'KYC re-upload failed');
      return;
    }
    setReuploadDoneMsg(
      `KYC दस्तावेज सफलतापूर्वक पुनः अपलोड हो गए (${(res.uploadedTypes || []).join(', ')})। आवेदन पुनः सत्यापन (UNDER VERIFICATION) में भेज दिया गया है।`
    );
    setKycFiles({});
  };

  const handleClose = () => {
    setSubmittedCode(null);
    setReuploadDoneMsg(null);
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-2 sm:p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-4">
        <div className="bg-[#142B3B] p-4 sm:p-5 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#13A89E]/20 border border-[#13A89E]/40 flex items-center justify-center shrink-0">
              <Store className="w-5 h-5 text-[#7EE6DE]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {isHindi ? 'दुकानदार पंजीकरण व एन्क्रिप्टेड KYC पोर्टल' : 'Shopkeeper Registration & Encrypted KYC'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {isHindi
                  ? 'Village Master अनिवार्य · AES-256 सुरक्षित KYC दस्तावेज · स्वीकृति पर स्वचालित Welcome Email'
                  : 'Village Master Mandatory · AES-256 Encrypted KYC · Auto Welcome Email on Approval'}
              </p>
            </div>
          </div>
          <button type="button" onClick={handleClose} className="p-1.5 rounded-lg text-slate-300 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="bg-slate-100 dark:bg-slate-800/70 px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('REGISTER');
              setError(null);
            }}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              mode === 'REGISTER' ? 'bg-[#142B3B] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            New Shopkeeper Registration
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('REUPLOAD');
              setError(null);
            }}
            className={`px-3 py-1.5 rounded-lg cursor-pointer ${
              mode === 'REUPLOAD' ? 'bg-[#13A89E] text-white' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Incomplete KYC? Upload Missing Documents
          </button>
        </div>

        <div className="p-4 sm:p-6 max-h-[78vh] overflow-y-auto text-slate-900 dark:text-slate-100">
          {mode === 'REUPLOAD' ? (
            <form onSubmit={handleReuploadSubmit} className="space-y-4 text-xs">
              {error && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-200 flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}
              {reuploadDoneMsg && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl text-emerald-700 dark:text-emerald-200 flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{reuploadDoneMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Registered Mobile Number *</label>
                  <input
                    type="tel"
                    maxLength={10}
                    required
                    value={reuploadPhone}
                    onChange={(e) => setReuploadPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit Mobile"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Application Code (e.g. MI-RET-0001) *</label>
                  <input
                    type="text"
                    required
                    value={reuploadCode}
                    onChange={(e) => setReuploadCode(e.target.value.toUpperCase())}
                    placeholder="MI-RET-0001"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono uppercase"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {KYC_UPLOAD_SLOTS.map((slot) => {
                  const picked = kycFiles[slot.docType];
                  return (
                    <div key={slot.docType} className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                      <div className="font-bold text-[11px]">{slot.label}</div>
                      {picked ? (
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="truncate font-mono text-emerald-700 dark:text-emerald-300">{picked.originalName}</span>
                          <button type="button" onClick={() => removeKycFile(slot.docType)} className="text-rose-600 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold text-[10px] cursor-pointer">
                          <Upload className="w-3 h-3" />
                          <span>Choose File</span>
                          <input
                            type="file"
                            accept={slot.allowPdf ? 'image/png,image/jpeg,image/webp,application/pdf' : 'image/png,image/jpeg,image/webp'}
                            onChange={(e) => handleKycFilePick(slot.docType, e, slot.allowPdf)}
                            className="hidden"
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-end gap-2">
                <button type="button" onClick={handleClose} className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer">
                  Close
                </button>
                <button type="submit" disabled={loading} className="px-5 py-2 rounded-lg bg-[#13A89E] text-white font-bold cursor-pointer">
                  {loading ? 'Uploading...' : 'Submit Missing KYC Documents'}
                </button>
              </div>
            </form>
          ) : submittedCode ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-700">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold">
                {isHindi ? 'आवेदन व KYC सफलतापूर्वक दर्ज हो गया!' : 'Registration & KYC Submitted for Verification!'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                <strong>{shopName}</strong> (Application Code: <strong className="font-mono">{submittedCode}</strong>) — गाँव:{' '}
                <strong>{selectedVillage?.name}</strong> (PIN: {pincode}) का आवेदन <strong>PENDING_APPROVAL</strong> में भेज दिया गया है।
                Admin / Authorized Biller द्वारा KYC व Village स्वीकृति के बाद आपके Email (<strong>{email}</strong>) पर Welcome Email भेजा जाएगा।
              </p>
              <button
                type="button"
                onClick={handleClose}
                className="px-6 py-2.5 bg-[#142B3B] text-white rounded-lg font-bold text-xs cursor-pointer"
              >
                {isHindi ? 'बंद करें' : 'Close'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs">
              {error && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 rounded-xl text-rose-700 dark:text-rose-200 flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">1. Shop Name / दुकान का नाम *</label>
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Gupta Kirana Store"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">2. Shopkeeper Name / मालिक का नाम *</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g. Rajesh Gupta"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">3. Mobile Number / मोबाइल नंबर *</label>
                  <input
                    type="tel"
                    maxLength={10}
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="10-digit Mobile"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">4. Alternate Mobile (Optional)</label>
                  <input
                    type="tel"
                    maxLength={10}
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="Alternate 10-digit Mobile"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1">5. Email Address (Mandatory for Welcome Email) *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="shop@example.com"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold mb-1">6. Full Shop Address / पूरा पता *</label>
                  <input
                    type="text"
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Shop No., Main Market / Road, Landmark"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              {/* Mandatory Searchable Village Master Dropdown */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="relative">
                  <label className="block font-bold mb-1 text-[#142B3B] dark:text-[#7EE6DE]">
                    9. Village (Mandatory Searchable Village Master Dropdown) *
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      value={villageSearch}
                      onFocus={() => setVillageDropdownOpen(true)}
                      onChange={(e) => {
                        setVillageSearch(e.target.value);
                        setVillageId('');
                        setVillageDropdownOpen(true);
                      }}
                      placeholder={
                        isHindi
                          ? 'गाँव का नाम, कोड या PIN खोजकर चुनें...'
                          : 'Search & pick Village by Name, Code, Tehsil or PIN...'
                      }
                      className="w-full pl-8 pr-8 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                    />
                    {selectedVillage && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 absolute right-2.5 top-2.5" />
                    )}
                  </div>

                  {villageDropdownOpen && (
                    <div className="absolute z-30 mt-1 w-full max-h-48 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl shadow-lg divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredVillages.length === 0 ? (
                        <div className="p-3 text-slate-500 text-[11px]">
                          {isHindi
                            ? 'Village Master में कोई सक्रिय गाँव नहीं मिला। केवल सूची से चुनें (नया गाँव एडमिन/बिलर जोड़ते हैं)।'
                            : 'No matching active village in Master. Only Admin/Authorized Biller can add new villages.'}
                        </div>
                      ) : (
                        filteredVillages.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => handleSelectVillage(v)}
                            className={`w-full text-left px-3 py-2 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 cursor-pointer ${
                              villageId === v.id ? 'bg-emerald-50 dark:bg-slate-800 font-bold' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-[#13A89E] shrink-0" />
                              <span className="truncate">
                                {v.name} {v.hindiName ? `(${v.hindiName})` : ''}
                              </span>
                            </div>
                            <span className="text-[11px] text-slate-500 whitespace-nowrap font-mono">
                              {[v.tehsil, v.district, v.pincode].filter(Boolean).join(' · ')}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block font-bold mb-1">10. PIN Code *</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="6-digit PIN"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">7. District</label>
                    <input
                      type="text"
                      value={district}
                      onChange={(e) => setDistrict(e.target.value)}
                      placeholder="Auto from Village"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">8. Town / Tehsil</label>
                    <input
                      type="text"
                      value={tehsil}
                      onChange={(e) => setTehsil(e.target.value)}
                      placeholder="Auto from Village"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-bold mb-1">11. Shop Type *</label>
                  <select
                    value={businessType}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBusinessType(val);
                      if (val.toLowerCase().includes('wholesale')) setCategory('WHOLESALE');
                      else setCategory('RETAILER');
                    }}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    {SHOP_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">12. PAN Card Number (Optional)</label>
                  <input
                    type="text"
                    maxLength={10}
                    value={panCard}
                    onChange={(e) => setPanCard(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 uppercase font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">13. Aadhaar Number (Optional)</label>
                  <input
                    type="text"
                    maxLength={12}
                    value={aadharCard}
                    onChange={(e) => setAadharCard(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="12-digit Aadhaar"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">14. GST Number (Optional)</label>
                  <input
                    type="text"
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                    placeholder="08ABCDE1234F1Z5"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 uppercase font-mono"
                  />
                </div>
              </div>

              {/* Encrypted KYC Documents Section */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#13A89E]" />
                      <span>15. Shopkeeper KYC Document Uploads (AES-256 Encrypted)</span>
                    </div>
                    <p className="text-[10px] text-slate-500">
                      कैमरा या गैलरी से दस्तावेज चुनें (Max 5 MB each · PNG/JPG/WEBP, docs/GST में PDF भी मान्य)
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {KYC_UPLOAD_SLOTS.map((slot) => {
                    const picked = kycFiles[slot.docType];
                    return (
                      <div
                        key={slot.docType}
                        className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <div className="font-bold text-[11px]">{slot.label}</div>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                            {slot.requiredHint}
                          </span>
                        </div>

                        {picked ? (
                          <div className="space-y-1.5">
                            {picked.mimeType.includes('pdf') ? (
                              <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center gap-2 text-[10px] font-mono">
                                <FileText className="w-4 h-4 text-[#13A89E] shrink-0" />
                                <span className="truncate">{picked.originalName}</span>
                              </div>
                            ) : (
                              <img
                                src={picked.dataUrl}
                                alt={slot.label}
                                className="w-full h-20 object-cover rounded-lg border border-slate-200 dark:border-slate-700"
                              />
                            )}
                            <div className="flex items-center justify-between gap-2 text-[10px]">
                              <label className="text-[#13A89E] font-bold cursor-pointer hover:underline">
                                Replace
                                <input
                                  type="file"
                                  accept={slot.allowPdf ? 'image/png,image/jpeg,image/webp,application/pdf' : 'image/png,image/jpeg,image/webp'}
                                  onChange={(e) => handleKycFilePick(slot.docType, e, slot.allowPdf)}
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => removeKycFile(slot.docType)}
                                className="text-rose-600 font-bold inline-flex items-center gap-0.5 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Remove
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1.5">
                            {slot.allowCamera && (
                              <label className="px-2 py-1.5 rounded-lg bg-[#142B3B] text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer">
                                <Camera className="w-3 h-3" />
                                <span>Camera</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  capture="environment"
                                  onChange={(e) => handleKycFilePick(slot.docType, e, slot.allowPdf)}
                                  className="hidden"
                                />
                              </label>
                            )}
                            <label className="px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer">
                              <Upload className="w-3 h-3" />
                              <span>Gallery / File</span>
                              <input
                                type="file"
                                accept={slot.allowPdf ? 'image/png,image/jpeg,image/webp,application/pdf' : 'image/png,image/jpeg,image/webp'}
                                onChange={(e) => handleKycFilePick(slot.docType, e, slot.allowPdf)}
                                className="hidden"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <label className="flex items-start gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 cursor-pointer text-[11px]">
                  <input
                    type="checkbox"
                    checked={kycConsentGiven}
                    onChange={(e) => setKycConsentGiven(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>
                    मैं Monika Industries को केवल व्यापारिक व KYC सत्यापन के लिए मेरे अपलोड किए गए दस्तावेजों को AES-256 एन्क्रिप्शन के साथ सुरक्षित रूप से जांचने की स्पष्ट सहमति (KYC Consent) देता/देती हूँ।
                  </span>
                </label>
              </div>

              <div>
                <label className="block font-bold mb-1">16. Remarks (Optional)</label>
                <input
                  type="text"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Any landmark, timing or verification note..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-1/3 py-2.5 bg-slate-100 dark:bg-slate-800 rounded-lg font-bold cursor-pointer"
                >
                  {isHindi ? 'रद्द करें' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-2/3 py-2.5 bg-[#142B3B] hover:bg-[#1e3d52] text-white rounded-lg font-bold cursor-pointer disabled:opacity-60"
                >
                  {loading ? 'Encrypting & Submitting...' : isHindi ? 'पंजीकरण व KYC सबमिट करें' : 'Submit Registration & KYC'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
