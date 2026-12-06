import React, { useMemo, useState } from 'react';
import {
  Store,
  User as UserIcon,
  Phone,
  Mail,
  Lock,
  Eye,
  EyeOff,
  MapPin,
  Search,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  Trash2,
  Camera,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Clock,
  XCircle,
  RefreshCw,
  Building2,
  Check,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { KycDocType } from '../../types';

export interface AuthPasswordPolicy {
  minLength: number;
  requireUppercase: boolean;
  requireNumber: boolean;
  requireSpecial: boolean;
}

interface ShopkeeperRegistrationFlowProps {
  passwordPolicy: AuthPasswordPolicy;
  onGoToLogin: () => void;
  onBackToWebsite: () => void;
}

interface LocalKycFile {
  dataUrl: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

const KYC_DOC_SLOTS: Array<{
  docType: KycDocType;
  labelEn: string;
  labelHi: string;
  required: boolean;
  accept: string;
  hintEn: string;
  hintHi: string;
}> = [
  {
    docType: 'SHOP_PHOTO',
    labelEn: 'Shop Front Photo',
    labelHi: 'दुकान की फ्रंट फोटो',
    required: true,
    accept: 'image/jpeg,image/png,image/webp',
    hintEn: 'Clear front photo showing shop signboard',
    hintHi: 'दुकान के नाम/बोर्ड सहित स्पष्ट फोटो',
  },
  {
    docType: 'OWNER_PHOTO',
    labelEn: 'Shopkeeper Photo',
    labelHi: 'दुकानदार की फोटो',
    required: true,
    accept: 'image/jpeg,image/png,image/webp',
    hintEn: 'Recent clear portrait of shop owner',
    hintHi: 'दुकान मालिक की हालिया स्पष्ट फोटो',
  },
  {
    docType: 'AADHAAR_FRONT',
    labelEn: 'Aadhaar Card (Front)',
    labelHi: 'आधार कार्ड (सामने)',
    required: true,
    accept: 'image/jpeg,image/png,image/webp,application/pdf',
    hintEn: 'JPG, PNG, WebP or PDF (max 5 MB)',
    hintHi: 'JPG, PNG, WebP या PDF (अधिकतम 5 MB)',
  },
  {
    docType: 'AADHAAR_BACK',
    labelEn: 'Aadhaar Card (Back)',
    labelHi: 'आधार कार्ड (पीछे)',
    required: true,
    accept: 'image/jpeg,image/png,image/webp,application/pdf',
    hintEn: 'Address side clearly readable',
    hintHi: 'पते वाला हिस्सा स्पष्ट दिखना चाहिए',
  },
  {
    docType: 'PAN_CARD',
    labelEn: 'PAN Card',
    labelHi: 'पैन कार्ड',
    required: true,
    accept: 'image/jpeg,image/png,image/webp,application/pdf',
    hintEn: 'Mandatory for KYC & billing verification',
    hintHi: 'KYC और बिलिंग सत्यापन के लिए अनिवार्य',
  },
  {
    docType: 'GST_CERTIFICATE',
    labelEn: 'GST Certificate (Optional)',
    labelHi: 'GST प्रमाण पत्र (वैकल्पिक)',
    required: false,
    accept: 'image/jpeg,image/png,image/webp,application/pdf',
    hintEn: 'Upload if your shop is GST registered',
    hintHi: 'यदि आपकी दुकान GST पंजीकृत है तो अपलोड करें',
  },
];

export function evaluatePasswordStrength(
  pwd: string,
  policy: AuthPasswordPolicy
): {
  score: number;
  labelEn: string;
  labelHi: string;
  barColor: string;
  meetsPolicy: boolean;
  checks: Array<{ ok: boolean; textEn: string; textHi: string }>;
} {
  const minLen = Math.max(6, policy.minLength || 6);
  const hasLen = pwd.length >= minLen;
  const hasUpper = /[A-Z]/.test(pwd);
  const hasLower = /[a-z]/.test(pwd);
  const hasNum = /\d/.test(pwd);
  const hasSpecial = /[^A-Za-z0-9]/.test(pwd);

  let score = 0;
  if (hasLen) score += 1;
  if (pwd.length >= 10) score += 1;
  if (hasUpper && hasLower) score += 1;
  if (hasNum) score += 1;
  if (hasSpecial) score += 1;

  const meetsPolicy =
    hasLen &&
    (!policy.requireUppercase || hasUpper) &&
    (!policy.requireNumber || hasNum) &&
    (!policy.requireSpecial || hasSpecial);

  const checks: Array<{ ok: boolean; textEn: string; textHi: string }> = [
    { ok: hasLen, textEn: `At least ${minLen} characters`, textHi: `कम से कम ${minLen} अक्षर` },
    {
      ok: hasUpper,
      textEn: policy.requireUppercase ? 'Uppercase letter (required)' : 'Uppercase letter (recommended)',
      textHi: policy.requireUppercase ? 'बड़ा अक्षर A-Z (अनिवार्य)' : 'बड़ा अक्षर A-Z (सुझाव)',
    },
    {
      ok: hasNum,
      textEn: policy.requireNumber ? 'Number 0-9 (required)' : 'Number 0-9 (recommended)',
      textHi: policy.requireNumber ? 'अंक 0-9 (अनिवार्य)' : 'अंक 0-9 (सुझाव)',
    },
    {
      ok: hasSpecial,
      textEn: policy.requireSpecial ? 'Special character (required)' : 'Special symbol (recommended)',
      textHi: policy.requireSpecial ? 'विशेष चिह्न (अनिवार्य)' : 'विशेष चिह्न (सुझाव)',
    },
  ];

  if (!pwd) {
    return { score: 0, labelEn: '', labelHi: '', barColor: 'bg-[var(--erp-border)]', meetsPolicy: false, checks };
  }
  if (score <= 1 || !meetsPolicy) {
    return { score: 1, labelEn: 'Weak', labelHi: 'कमज़ोर', barColor: 'bg-rose-500', meetsPolicy, checks };
  }
  if (score === 2) {
    return { score: 2, labelEn: 'Fair', labelHi: 'सामान्य', barColor: 'bg-amber-500', meetsPolicy, checks };
  }
  if (score === 3 || score === 4) {
    return { score: 3, labelEn: 'Good', labelHi: 'अच्छा', barColor: 'bg-[#0D7A6F]', meetsPolicy, checks };
  }
  return { score: 4, labelEn: 'Strong', labelHi: 'मजबूत', barColor: 'bg-emerald-600', meetsPolicy, checks };
}

export const ShopkeeperRegistrationFlow: React.FC<ShopkeeperRegistrationFlowProps> = ({
  passwordPolicy,
  onGoToLogin,
  onBackToWebsite,
}) => {
  const { registerShopkeeper, reuploadPublicKycDocs, publicVillages, villages, language } = useApp();
  const isHindi = language === 'hi';

  const activeVillages = useMemo(() => {
    const src = publicVillages && publicVillages.length > 0 ? publicVillages : villages;
    return (src || [])
      .filter((v) => !('isActive' in v) || v.isActive !== false)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [publicVillages, villages]);

  const [subTab, setSubTab] = useState<'NEW' | 'STATUS' | 'REUPLOAD'>('NEW');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1 — Shop & Account Credentials
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [businessType, setBusinessType] = useState('Retail Kirana Store');
  const [gstNumber, setGstNumber] = useState('');
  const [panCard, setPanCard] = useState('');
  const [aadharCard, setAadharCard] = useState('');

  // Step 2 — Village Master & Full Address (NO free-text village, NO beat field)
  const [villageId, setVillageId] = useState('');
  const [villageSearch, setVillageSearch] = useState('');
  const [villageDropdownOpen, setVillageDropdownOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [address, setAddress] = useState('');

  // Step 3 — Shop Photo & Encrypted KYC Docs
  const [kycFiles, setKycFiles] = useState<Partial<Record<KycDocType, LocalKycFile>>>({});
  const [uploadingSlot, setUploadingSlot] = useState<KycDocType | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [kycConsentGiven, setKycConsentGiven] = useState(false);

  // Submission & status states
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    retailerCode: string;
    shopName: string;
    villageName: string;
    docsCount: number;
  } | null>(null);

  // Check Registration Status tab state
  const [statusCode, setStatusCode] = useState('');
  const [statusPhone, setStatusPhone] = useState('');
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusResult, setStatusResult] = useState<{
    retailerCode: string;
    shopName: string;
    village: string;
    status: 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'BLOCKED';
    kycStatus: string;
    rejectionReason?: string;
    missingDocumentsRequested?: KycDocType[];
    loginId?: string;
  } | null>(null);

  // Reupload Missing KYC tab state
  const [reuploadCode, setReuploadCode] = useState('');
  const [reuploadPhone, setReuploadPhone] = useState('');
  const [reuploadFiles, setReuploadFiles] = useState<Partial<Record<KycDocType, LocalKycFile>>>({});
  const [reuploadConsent, setReuploadConsent] = useState(true);
  const [reuploadLoading, setReuploadLoading] = useState(false);
  const [reuploadMsg, setReuploadMsg] = useState<string | null>(null);
  const [reuploadErr, setReuploadErr] = useState<string | null>(null);

  const selectedVillage = useMemo(
    () => activeVillages.find((v) => v.id === villageId),
    [activeVillages, villageId]
  );

  const filteredVillages = useMemo(() => {
    const q = villageSearch.trim().toLowerCase();
    if (!q) return activeVillages;
    return activeVillages.filter(
      (v) =>
        v.name.toLowerCase().includes(q) ||
        (v.pincode || '').includes(q) ||
        (v.tehsil || '').toLowerCase().includes(q) ||
        (v.district || '').toLowerCase().includes(q)
    );
  }, [activeVillages, villageSearch]);

  const strength = useMemo(
    () => evaluatePasswordStrength(password, passwordPolicy),
    [password, passwordPolicy]
  );

  const uploadedDocsCount = useMemo(
    () => Object.values(kycFiles).filter(Boolean).length,
    [kycFiles]
  );

  const handleFileChange = (
    docType: KycDocType,
    file: File | null,
    target: 'NEW' | 'REUPLOAD'
  ) => {
    if (!file) return;
    if (target === 'NEW') setError(null);
    else setReuploadErr(null);

    if (file.size > 5 * 1024 * 1024) {
      const msg = isHindi
        ? 'फ़ाइल का आकार 5 MB से अधिक नहीं होना चाहिए।'
        : 'File size must not exceed 5 MB.';
      if (target === 'NEW') setError(msg);
      else setReuploadErr(msg);
      return;
    }

    const isPhotoOnly = docType === 'SHOP_PHOTO' || docType === 'OWNER_PHOTO';
    const validMimes = isPhotoOnly
      ? ['image/jpeg', 'image/png', 'image/webp']
      : ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validMimes.includes(file.type)) {
      const msg = isPhotoOnly
        ? isHindi
          ? 'केवल JPG, PNG या WebP फ़ोटो अपलोड करें।'
          : 'Only JPG, PNG, or WebP photos are allowed.'
        : isHindi
        ? 'केवल JPG, PNG, WebP या PDF दस्तावेज अपलोड करें।'
        : 'Only JPG, PNG, WebP, or PDF documents are allowed.';
      if (target === 'NEW') setError(msg);
      else setReuploadErr(msg);
      return;
    }

    setUploadingSlot(docType);
    setUploadProgress(25);
    const reader = new FileReader();
    reader.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        setUploadProgress(Math.min(95, Math.round((ev.loaded / ev.total) * 100)));
      }
    };
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const entry: LocalKycFile = {
        dataUrl,
        originalName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      };
      if (target === 'NEW') {
        setKycFiles((prev) => ({ ...prev, [docType]: entry }));
      } else {
        setReuploadFiles((prev) => ({ ...prev, [docType]: entry }));
      }
      setUploadProgress(100);
      setTimeout(() => {
        setUploadingSlot(null);
        setUploadProgress(0);
      }, 280);
    };
    reader.onerror = () => {
      setUploadingSlot(null);
      setUploadProgress(0);
      const msg = isHindi ? 'फ़ाइल पढ़ने में त्रुटि हुई।' : 'Could not read the selected file.';
      if (target === 'NEW') setError(msg);
      else setReuploadErr(msg);
    };
    reader.readAsDataURL(file);
  };

  const validateStep1 = (): boolean => {
    setError(null);
    if (!shopName.trim() || !ownerName.trim()) {
      setError(
        isHindi
          ? 'दुकान का नाम और मालिक का नाम दर्ज करना अनिवार्य है।'
          : 'Shop Name and Owner Name are required.'
      );
      return false;
    }
    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length !== 10) {
      setError(
        isHindi
          ? 'कृपया सही 10 अंकों का मोबाइल नंबर दर्ज करें।'
          : 'Please enter a valid 10-digit Mobile Number.'
      );
      return false;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError(
        isHindi
          ? 'कृपया सही Email Address दर्ज करें (खाता सत्यापन व रिकवरी के लिए अनिवार्य)।'
          : 'Please enter a valid Email Address (required for activation & recovery).'
      );
      return false;
    }
    if (!strength.meetsPolicy) {
      setError(
        isHindi
          ? `कृपया कम से कम ${passwordPolicy.minLength} अक्षरों का सुरक्षित पासवर्ड चुनें।`
          : `Please choose a password that meets the security policy (minimum ${passwordPolicy.minLength} characters).`
      );
      return false;
    }
    if (password !== confirmPassword) {
      setError(
        isHindi
          ? 'पासवर्ड और कन्फर्म पासवर्ड मेल नहीं खा रहे हैं।'
          : 'Password and Confirm Password do not match.'
      );
      return false;
    }
    const cleanPan = panCard.trim().toUpperCase();
    if (cleanPan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanPan)) {
      setError(
        isHindi
          ? 'मान्य PAN नंबर दर्ज करें (उदा. ABCDE1234F)।'
          : 'Please enter a valid PAN Number (e.g. ABCDE1234F).'
      );
      return false;
    }
    return true;
  };

  const validateStep2 = (): boolean => {
    setError(null);
    if (!villageId || !selectedVillage) {
      setError(
        isHindi
          ? 'कृपया Village Master सूची से अपना गाँव चुनें (कस्टम गाँव लिखने की अनुमति नहीं है)।'
          : 'Please select your Village from the official Village Master list.'
      );
      return false;
    }
    const cleanPin = pincode.replace(/\D/g, '');
    if (cleanPin.length !== 6) {
      setError(
        isHindi
          ? 'कृपया 6 अंकों का सही PIN Code दर्ज करें।'
          : 'Please enter a valid 6-digit PIN Code.'
      );
      return false;
    }
    if (!address.trim() || address.trim().length < 6) {
      setError(
        isHindi
          ? 'कृपया दुकान का पूरा पता दर्ज करें।'
          : 'Please enter your complete Shop Address.'
      );
      return false;
    }
    return true;
  };

  const validateStep3 = (): boolean => {
    setError(null);
    const missingRequired = KYC_DOC_SLOTS.filter((slot) => slot.required && !kycFiles[slot.docType]);
    if (missingRequired.length > 0) {
      setError(
        isHindi
          ? `कृपया सभी अनिवार्य दस्तावेज अपलोड करें: ${missingRequired.map((m) => m.labelHi).join(', ')}`
          : `Please upload all required documents: ${missingRequired.map((m) => m.labelEn).join(', ')}`
      );
      return false;
    }
    if (!kycConsentGiven) {
      setError(
        isHindi
          ? 'कृपया KYC दस्तावेज़ सत्यापन और गोपनीयता सहमति पर टिक करें।'
          : 'Please confirm your KYC & Privacy Consent before continuing.'
      );
      return false;
    }
    return true;
  };

  const handleNextStep = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2 && validateStep2()) setStep(3);
    else if (step === 3 && validateStep3()) setStep(4);
  };

  const handleFinalSubmit = async () => {
    setError(null);
    if (!validateStep1() || !validateStep2() || !validateStep3()) return;
    setSubmitting(true);
    const cleanPhone = phone.replace(/\D/g, '').slice(-10);
    const cleanWa = (whatsappNumber.replace(/\D/g, '') || cleanPhone).slice(-10);

    const kycPayload: Record<string, { dataUrl: string; originalName: string }> = {};
    (Object.keys(kycFiles) as KycDocType[]).forEach((dt) => {
      const f = kycFiles[dt];
      if (f) {
        kycPayload[dt] = { dataUrl: f.dataUrl, originalName: f.originalName };
      }
    });

    const res = await registerShopkeeper({
      shopName: shopName.trim(),
      ownerName: ownerName.trim(),
      phone: cleanPhone,
      whatsappNumber: cleanWa,
      email: email.trim().toLowerCase(),
      password,
      businessType,
      gstNumber: gstNumber.trim().toUpperCase() || undefined,
      panCard: panCard.trim().toUpperCase() || undefined,
      aadharCard: aadharCard.replace(/\s+/g, '') || undefined,
      address: address.trim(),
      village: selectedVillage!.name,
      villageId: selectedVillage!.id,
      tehsil: selectedVillage!.tehsil,
      district: selectedVillage!.district,
      state: 'Rajasthan',
      pincode: pincode.replace(/\D/g, '').slice(0, 6),
      beatId: '',
      category: 'RETAILER',
      creditLimit: 0,
      loyaltyPoints: 0,
      registrationSource: 'SELF_WEB',
      photoUrl: kycFiles.SHOP_PHOTO?.dataUrl,
      kycFiles: kycPayload,
      kycConsentGiven,
    });
    setSubmitting(false);

    if (!res.success) {
      setError(
        res.error ||
          (isHindi ? 'पंजीकरण सबमिट करने में समस्या हुई।' : 'Could not submit shop registration.')
      );
      return;
    }

    setSubmittedInfo({
      retailerCode: res.retailerCode || 'PENDING',
      shopName: shopName.trim(),
      villageName: selectedVillage!.name,
      docsCount: uploadedDocsCount,
    });
    setStatusCode(res.retailerCode || '');
    setStatusPhone(cleanPhone);
  };

  const handleCheckStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setStatusResult(null);
    const cleanPhone = statusPhone.replace(/\D/g, '').slice(-10);
    if (!statusCode.trim() || cleanPhone.length < 10) {
      setStatusError(
        isHindi
          ? 'आवेदन कोड (जैसे MI-RET-0001) और 10 अंकों का मोबाइल नंबर दर्ज करें।'
          : 'Enter your Application Code (e.g. MI-RET-0001) and 10-digit Mobile Number.'
      );
      return;
    }
    setStatusLoading(true);
    try {
      const resp = await fetch('/api/public/registration-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ retailerCode: statusCode.trim().toUpperCase(), phone: cleanPhone }),
      });
      const data = await resp.json().catch(() => ({}));
      setStatusLoading(false);
      if (!resp.ok) {
        setStatusError(
          data?.error || (isHindi ? 'कोई मेल खाता आवेदन नहीं मिला।' : 'Application not found.')
        );
        return;
      }
      setStatusResult(data);
    } catch {
      setStatusLoading(false);
      setStatusError(
        isHindi ? 'नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।' : 'Network error. Please try again.'
      );
    }
  };

  const handleReuploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReuploadErr(null);
    setReuploadMsg(null);
    const cleanPhone = reuploadPhone.replace(/\D/g, '').slice(-10);
    const documents: Array<{ docType: KycDocType; dataUrl: string; originalName?: string }> = [];
    (Object.keys(reuploadFiles) as KycDocType[]).forEach((dt) => {
      const f = reuploadFiles[dt];
      if (f) documents.push({ docType: dt, dataUrl: f.dataUrl, originalName: f.originalName });
    });
    if (!reuploadCode.trim() || cleanPhone.length < 10) {
      setReuploadErr(
        isHindi
          ? 'आवेदन कोड और 10 अंकों का पंजीकृत मोबाइल नंबर दर्ज करें।'
          : 'Enter your Application Code and registered 10-digit Mobile Number.'
      );
      return;
    }
    if (documents.length === 0) {
      setReuploadErr(
        isHindi ? 'कम से कम एक KYC दस्तावेज चुनें।' : 'Select at least one KYC document to upload.'
      );
      return;
    }
    if (!reuploadConsent) {
      setReuploadErr(
        isHindi ? 'कृपया KYC सहमति की पुष्टि करें।' : 'Please confirm KYC & Privacy Consent.'
      );
      return;
    }
    setReuploadLoading(true);
    const res = await reuploadPublicKycDocs({
      retailerCode: reuploadCode.trim().toUpperCase(),
      phone: cleanPhone,
      documents,
    });
    setReuploadLoading(false);
    if (!res.success) {
      setReuploadErr(res.error || (isHindi ? 'अपलोड असफल रहा।' : 'Could not upload documents.'));
      return;
    }
    setReuploadMsg(
      isHindi
        ? 'आपके KYC दस्तावेज सफलतापूर्वक पुनः सबमिट हो गए हैं। Admin/Biller शीघ्र सत्यापन करेंगे।'
        : 'Your KYC documents have been uploaded and queued for Admin / Biller verification.'
    );
    setReuploadFiles({});
  };

  // Post-submit Pending Approval celebration / confirmation screen
  if (submittedInfo) {
    return (
      <div className="space-y-6 mi-animate-in">
        <div className="rounded-2xl bg-[#0B1528] text-[#FAF8F4] p-6 sm:p-7 border border-[#C8A258]/30 relative overflow-hidden">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#0D7A6F]/25 border border-[#0D7A6F]/50 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-[#4CE0D2]" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.18em] font-semibold text-[#C8A258]">
                {isHindi ? 'आवेदन प्राप्त हुआ' : 'Application Received'}
              </p>
              <h3 className="font-editorial text-2xl font-semibold text-[#FAF8F4] mt-1">
                {isHindi ? 'सत्यापन के लिए लंबित' : 'Pending Verification & Approval'}
              </h3>
              <p className="text-sm text-[#B7C5DB] mt-1.5 leading-relaxed">
                {isHindi
                  ? 'धन्यवाद! आपकी दुकान का पंजीकरण और एन्क्रिप्टेड KYC दस्तावेज मोनिका इंडस्ट्रीज को सफलतापूर्वक भेज दिए गए हैं।'
                  : 'Thank you! Your shop registration and encrypted KYC documents have been submitted to Monika Industries.'}
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
              <div className="text-[10px] uppercase tracking-wider text-[#9FB0CC]">
                {isHindi ? 'आवेदन कोड' : 'Application Code'}
              </div>
              <div className="font-mono text-base font-bold text-[#C8A258] mt-0.5">
                {submittedInfo.retailerCode}
              </div>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
              <div className="text-[10px] uppercase tracking-wider text-[#9FB0CC]">
                {isHindi ? 'दुकान / गाँव' : 'Shop & Village'}
              </div>
              <div className="text-sm font-semibold text-[#FAF8F4] mt-0.5 truncate">
                {submittedInfo.shopName} · {submittedInfo.villageName}
              </div>
            </div>
            <div className="rounded-xl bg-white/5 border border-white/10 px-4 py-3">
              <div className="text-[10px] uppercase tracking-wider text-[#9FB0CC]">
                {isHindi ? 'वर्तमान स्थिति' : 'Current Status'}
              </div>
              <div className="text-sm font-semibold text-amber-300 mt-0.5 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                {isHindi ? 'स्वीकृति लंबित' : 'Pending Approval'}
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-5 space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--erp-muted)]">
            {isHindi ? 'आगे क्या होगा?' : 'What Happens Next'}
          </h4>
          <ol className="space-y-2.5 text-sm text-[var(--erp-text)]">
            <li className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-[#0D7A6F] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                {isHindi
                  ? `आपके ${submittedInfo.docsCount} एन्क्रिप्टेड KYC दस्तावेज और गाँव विवरण एडमिन / बिलिंग टीम को भेजे गए हैं।`
                  : `Your ${submittedInfo.docsCount} encrypted KYC documents and village details are queued for Admin / Billing verification.`}
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-[#16366B] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                {isHindi
                  ? 'स्वीकृति के बाद आपको आपका Login ID और Welcome Email प्राप्त होगा।'
                  : 'Once approved, your account will be activated and your Login ID & Welcome Email will be issued.'}
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="w-5 h-5 rounded-full bg-[#C8A258] text-[#0B1528] text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                {isHindi
                  ? 'स्वीकृति मिलते ही आप अपने चुने हुए पासवर्ड से लॉगिन कर सीधे ऑनलाइन ऑर्डर कर सकेंगे।'
                  : 'After approval, sign in with your registered email/mobile and the password you just created to start ordering.'}
              </span>
            </li>
          </ol>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onGoToLogin}
            className="flex-1 min-h-[46px] px-5 py-3 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <span>{isHindi ? 'लॉगिन पेज पर जाएं' : 'Go to Login'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setSubmittedInfo(null);
              setSubTab('STATUS');
            }}
            className="min-h-[46px] px-5 py-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm font-semibold transition cursor-pointer"
          >
            {isHindi ? 'आवेदन स्थिति जांचें' : 'Track Status'}
          </button>
          <button
            type="button"
            onClick={onBackToWebsite}
            className="min-h-[46px] px-4 py-3 rounded-xl text-[var(--erp-muted)] hover:text-[var(--erp-text)] text-sm font-medium transition cursor-pointer"
          >
            {isHindi ? 'वेबसाइट पर लौटें' : 'Back to Website'}
          </button>
        </div>
      </div>
    );
  }

  const stepsMeta = [
    { id: 1 as const, en: 'Shop & Account', hi: 'दुकान व खाता' },
    { id: 2 as const, en: 'Village & Address', hi: 'गाँव व पता' },
    { id: 3 as const, en: 'Shop Photo & KYC', hi: 'फोटो व KYC' },
    { id: 4 as const, en: 'Review & Submit', hi: 'समीक्षा व सबमिट' },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#C8A258]">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{isHindi ? 'दुकानदार पार्टनर पंजीकरण' : 'Shopkeeper Partner Onboarding'}</span>
        </div>
        <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--erp-text)] mt-1">
          {isHindi ? 'अपनी दुकान रजिस्टर करें' : 'Register Your Shop'}
        </h2>
        <p className="text-sm text-[var(--erp-muted)] mt-1">
          {isHindi
            ? 'मोनिका इंडस्ट्रीज से जुड़ें और ऑनलाइन ऑर्डर शुरू करें।'
            : 'Join Monika Industries and start ordering online.'}
        </p>
      </div>

      {/* Sub-tabs: New Registration / Application Status / Missing KYC Upload */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
        {[
          { key: 'NEW' as const, en: 'New Registration', hi: 'नया पंजीकरण' },
          { key: 'STATUS' as const, en: 'Application Status', hi: 'आवेदन स्थिति' },
          { key: 'REUPLOAD' as const, en: 'Upload Missing KYC', hi: 'बकाया KYC अपलोड' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setSubTab(tab.key);
              setError(null);
              setStatusError(null);
              setReuploadErr(null);
            }}
            className={`flex-1 min-w-[110px] py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer ${
              subTab === tab.key
                ? 'bg-[#0B1528] text-[#FAF8F4] shadow-xs'
                : 'text-[var(--erp-muted)] hover:text-[var(--erp-text)]'
            }`}
          >
            {isHindi ? tab.hi : tab.en}
          </button>
        ))}
      </div>

      {/* TAB 1: NEW SHOPKEEPER REGISTRATION */}
      {subTab === 'NEW' && (
        <div className="space-y-5">
          {/* Guided 4-Step Progress Indicator */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            {stepsMeta.map((s) => {
              const completed = step > s.id;
              const current = step === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={s.id > step}
                  onClick={() => {
                    if (s.id < step) {
                      setError(null);
                      setStep(s.id);
                    }
                  }}
                  className={`text-left p-2 rounded-xl border transition ${
                    current
                      ? 'border-[#C8A258] bg-[#C8A258]/10'
                      : completed
                      ? 'border-[#0D7A6F]/40 bg-[#0D7A6F]/5 cursor-pointer'
                      : 'border-[var(--erp-border)] bg-[var(--erp-surface)] opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center shrink-0 ${
                        completed
                          ? 'bg-[#0D7A6F] text-white'
                          : current
                          ? 'bg-[#0B1528] text-[#C8A258]'
                          : 'bg-[var(--erp-surface-2)] text-[var(--erp-muted)]'
                      }`}
                    >
                      {completed ? <Check className="w-3 h-3" /> : s.id}
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-semibold text-[var(--erp-text)] truncate">
                      {isHindi ? s.hi : s.en}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs sm:text-sm text-rose-700 dark:text-rose-300 flex items-start gap-2.5 font-medium"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: SHOP & ACCOUNT DETAILS */}
          {step === 1 && (
            <div className="space-y-4 mi-animate-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'दुकान का नाम *' : 'Shop Name *'}
                  </label>
                  <div className="relative">
                    <Store className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={shopName}
                      onChange={(e) => setShopName(e.target.value)}
                      placeholder={isHindi ? 'जैसे: श्री बालाजी किराना स्टोर' : 'e.g. Shree Balaji Kirana Store'}
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'दुकान मालिक का नाम *' : 'Owner Name *'}
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      value={ownerName}
                      onChange={(e) => setOwnerName(e.target.value)}
                      placeholder={isHindi ? 'जैसे: रमेश कुमार अग्रवाल' : 'e.g. Ramesh Kumar Agarwal'}
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'मोबाइल नंबर (10 अंक) *' : 'Mobile Number (10 digits) *'}
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="98XXXXXXXX"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'ईमेल पता (अनिवार्य) *' : 'Email Address *'}
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="shopname@example.com"
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                    />
                  </div>
                </div>
              </div>

              {/* Password + Confirm Password with Strength Indicator */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'पासवर्ड चुनें *' : 'Create Password *'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'पासवर्ड दोहराएं *' : 'Confirm Password *'}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full min-h-[44px] pl-10 pr-11 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((v) => !v)}
                      aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-2 top-1.5 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--erp-muted)] hover:text-[var(--erp-text)] cursor-pointer"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Password Strength Meter */}
              {password.length > 0 && (
                <div className="rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/70 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--erp-muted)]">
                      {isHindi ? 'पासवर्ड सुरक्षा स्तर' : 'Password Strength'}
                    </span>
                    <span className="font-bold text-[var(--erp-text)]">
                      {isHindi ? strength.labelHi : strength.labelEn}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 h-1.5">
                    {[1, 2, 3, 4].map((n) => (
                      <div
                        key={n}
                        className={`rounded-full transition-colors ${
                          strength.score >= n ? strength.barColor : 'bg-[var(--erp-border)]'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 pt-1">
                    {strength.checks.map((c, idx) => (
                      <div
                        key={idx}
                        className={`text-[11px] flex items-center gap-1.5 ${
                          c.ok ? 'text-[#0D7A6F] dark:text-[#4CE0D2] font-medium' : 'text-[var(--erp-muted)]'
                        }`}
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${c.ok ? 'opacity-100' : 'opacity-35'}`} />
                        <span>{isHindi ? c.textHi : c.textEn}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Business Type & Optional Tax Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'दुकान का प्रकार' : 'Shop Category'}
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                    <select
                      value={businessType}
                      onChange={(e) => setBusinessType(e.target.value)}
                      className="w-full min-h-[44px] pl-10 pr-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                    >
                      <option value="Retail Kirana Store">{isHindi ? 'किराना व जनरल स्टोर' : 'Retail Kirana & General Store'}</option>
                      <option value="Supermarket / Provision">{isHindi ? 'सुपरमार्केट / प्रोविजन स्टोर' : 'Supermarket / Provision Store'}</option>
                      <option value="Wholesale Trader">{isHindi ? 'होलसेल व्यापारी' : 'Wholesale Trader'}</option>
                      <option value="Tea Stall / Cafe / Catering">{isHindi ? 'चाय / कैफे / कैटरिंग सप्लायर' : 'Cafe / Catering / Paper Cup Buyer'}</option>
                      <option value="Sweet Shop / Bakery">{isHindi ? 'मिठाई व बेकरी' : 'Sweet Shop & Bakery'}</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'व्हाट्सएप नंबर (वैकल्पिक)' : 'WhatsApp Number (Optional)'}
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder={isHindi ? 'खाली छोड़ें तो मोबाइल नंबर माना जाएगा' : 'Leave blank if same as mobile'}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'GST नंबर (वैकल्पिक)' : 'GSTIN (Optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    value={gstNumber}
                    onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                    placeholder="08ABCDE1234F1Z5"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-sm font-mono uppercase focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'PAN नंबर (वैकल्पिक)' : 'PAN (Optional)'}
                  </label>
                  <input
                    type="text"
                    maxLength={10}
                    value={panCard}
                    onChange={(e) => setPanCard(e.target.value.toUpperCase())}
                    placeholder="ABCDE1234F"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-sm font-mono uppercase focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'आधार नंबर (वैकल्पिक)' : 'Aadhaar (Optional)'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={12}
                    value={aadharCard}
                    onChange={(e) => setAadharCard(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="12-digit number"
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: VILLAGE MASTER DROPDOWN & SHOP ADDRESS */}
          {step === 2 && (
            <div className="space-y-4 mi-animate-in">
              <div className="rounded-xl border border-[#C8A258]/30 bg-[#C8A258]/8 p-3 text-xs text-[var(--erp-text)] flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C8A258] shrink-0 mt-0.5" />
                <span>
                  {isHindi
                    ? 'कृपया केवल मोनिका इंडस्ट्रीज Village Master सूची से अपना गाँव/कस्बा चुनें। सेवा क्षेत्र सत्यापन के लिए यही मान्य है।'
                    : 'Select your Village / Town strictly from Monika Industries Village Master so your shop maps accurately to our delivery network.'}
                </span>
              </div>

              {/* Searchable Village Master Dropdown */}
              <div className="relative">
                <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                  {isHindi ? 'गाँव / कस्बा चुनें (Village Master) *' : 'Select Village / Town (Village Master) *'}
                </label>
                <div className="relative">
                  <Search className="w-4 h-4 text-[var(--erp-muted)] absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    value={villageDropdownOpen ? villageSearch : selectedVillage ? `${selectedVillage.name}${selectedVillage.pincode ? ` (${selectedVillage.pincode})` : ''}` : villageSearch}
                    onFocus={() => {
                      setVillageDropdownOpen(true);
                      if (selectedVillage) setVillageSearch('');
                    }}
                    onChange={(e) => {
                      setVillageSearch(e.target.value);
                      setVillageDropdownOpen(true);
                    }}
                    placeholder={
                      isHindi
                        ? `गाँव खोजें (${activeVillages.length} सक्रिय गाँव उपलब्ध)...`
                        : `Search village (${activeVillages.length} active villages)...`
                    }
                    className="w-full min-h-[46px] pl-10 pr-10 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                  />
                  {selectedVillage && !villageDropdownOpen && (
                    <CheckCircle2 className="w-4 h-4 text-[#0D7A6F] absolute right-3.5 top-3.5" />
                  )}
                </div>

                {villageDropdownOpen && (
                  <div className="mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] shadow-xl divide-y divide-[var(--erp-border)]/60 z-20 relative">
                    {filteredVillages.length === 0 ? (
                      <div className="p-4 text-center text-xs text-[var(--erp-muted)]">
                        {isHindi
                          ? 'यह गाँव वर्तमान सेवा सूची में नहीं मिला। कृपया अपने नजदीकी मुख्य गाँव का नाम खोजें या सपोर्ट से संपर्क करें।'
                          : 'No matching village found in Village Master. Try searching a nearby town or contact support.'}
                      </div>
                    ) : (
                      filteredVillages.map((v) => {
                        const active = v.id === villageId;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => {
                              setVillageId(v.id);
                              setVillageSearch(v.name);
                              if (v.pincode) setPincode(v.pincode);
                              setVillageDropdownOpen(false);
                              setError(null);
                            }}
                            className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-2 text-sm transition cursor-pointer ${
                              active
                                ? 'bg-[#0B1528] text-[#FAF8F4]'
                                : 'hover:bg-[var(--erp-surface-2)] text-[var(--erp-text)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="font-semibold truncate">{v.name}</div>
                              {(v.tehsil || v.district) && (
                                <div className={`text-[11px] truncate ${active ? 'text-[#B7C5DB]' : 'text-[var(--erp-muted)]'}`}>
                                  {[v.tehsil, v.district].filter(Boolean).join(', ')}
                                </div>
                              )}
                            </div>
                            {v.pincode && (
                              <span className={`font-mono text-xs shrink-0 ${active ? 'text-[#C8A258]' : 'text-[var(--erp-muted)]'}`}>
                                {v.pincode}
                              </span>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'पिन कोड (6 अंक) *' : 'PIN Code (6 digits) *'}
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="306104"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm font-mono focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                    {isHindi ? 'तहसील / जिला' : 'Tehsil / District'}
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={
                      selectedVillage
                        ? [selectedVillage.tehsil, selectedVillage.district, 'Rajasthan'].filter(Boolean).join(', ')
                        : isHindi
                        ? 'गाँव चुनने पर स्वतः भरेगा'
                        : 'Auto-filled from Village Master'
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface-2)] text-[var(--erp-muted)] text-sm cursor-not-allowed"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                  {isHindi ? 'दुकान का पूरा पता *' : 'Complete Shop Address *'}
                </label>
                <textarea
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={
                    isHindi
                      ? 'दुकान नंबर, मुख्य बाज़ार, गली / लैंडमार्क दर्ज करें'
                      : 'Shop No., Main Market, Road / Landmark'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] text-base sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B] dark:focus:ring-[#C8A258]"
                />
              </div>
            </div>
          )}

          {/* STEP 3: SHOP PHOTO & ENCRYPTED KYC DOCUMENTS */}
          {step === 3 && (
            <div className="space-y-4 mi-animate-in">
              <div className="rounded-xl border border-[#0D7A6F]/30 bg-[#0D7A6F]/8 p-3 text-xs text-[var(--erp-text)] flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#0D7A6F] shrink-0 mt-0.5" />
                <span>
                  {isHindi
                    ? 'आपके सभी KYC दस्तावेज सर्वर पर AES-256 एन्क्रिप्शन के साथ सुरक्षित रखे जाते हैं और केवल सत्यापन हेतु उपयोग होते हैं।'
                    : 'All uploaded KYC documents are encrypted using AES-256 on the server and strictly used for partner verification.'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {KYC_DOC_SLOTS.map((slot) => {
                  const uploaded = kycFiles[slot.docType];
                  const isBusy = uploadingSlot === slot.docType;
                  const isImg = uploaded?.mimeType.startsWith('image/');
                  return (
                    <div
                      key={slot.docType}
                      className={`rounded-xl border p-3.5 transition ${
                        uploaded
                          ? 'border-[#0D7A6F]/50 bg-[#0D7A6F]/5'
                          : 'border-[var(--erp-border)] bg-[var(--erp-surface)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                            <span>{isHindi ? slot.labelHi : slot.labelEn}</span>
                            {slot.required && <span className="text-rose-500">*</span>}
                          </div>
                          <div className="text-[11px] text-[var(--erp-muted)] mt-0.5">
                            {isHindi ? slot.hintHi : slot.hintEn}
                          </div>
                        </div>
                        {uploaded && (
                          <button
                            type="button"
                            onClick={() =>
                              setKycFiles((prev) => {
                                const next = { ...prev };
                                delete next[slot.docType];
                                return next;
                              })
                            }
                            aria-label="Remove document"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {isBusy && (
                        <div className="space-y-1.5 py-2">
                          <div className="h-1.5 w-full rounded-full bg-[var(--erp-surface-2)] overflow-hidden">
                            <div
                              className="h-full bg-[#0D7A6F] transition-all duration-150"
                              style={{ width: `${uploadProgress}%` }}
                            />
                          </div>
                          <p className="text-[11px] text-[var(--erp-muted)]">
                            {isHindi ? 'अपलोड हो रहा है...' : `Uploading ${uploadProgress}%...`}
                          </p>
                        </div>
                      )}

                      {!isBusy && uploaded ? (
                        <div className="flex items-center gap-3 mt-2">
                          {isImg ? (
                            <img
                              src={uploaded.dataUrl}
                              alt={slot.labelEn}
                              className="w-14 h-14 rounded-lg object-cover border border-[var(--erp-border)] shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-lg bg-[#16366B]/10 border border-[#16366B]/25 flex items-center justify-center shrink-0">
                              <FileText className="w-6 h-6 text-[#16366B] dark:text-[#93B4E8]" />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[var(--erp-text)] truncate">
                              {uploaded.originalName}
                            </p>
                            <p className="text-[11px] text-[#0D7A6F] dark:text-[#4CE0D2] font-medium">
                              {(uploaded.sizeBytes / 1024).toFixed(0)} KB · {isHindi ? 'तैयार' : 'Ready'}
                            </p>
                            <label className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#16366B] dark:text-[#C8A258] hover:underline mt-1 cursor-pointer">
                              <Upload className="w-3 h-3" />
                              <span>{isHindi ? 'बदलें' : 'Replace'}</span>
                              <input
                                type="file"
                                accept={slot.accept}
                                className="hidden"
                                onChange={(e) => handleFileChange(slot.docType, e.target.files?.[0] || null, 'NEW')}
                              />
                            </label>
                          </div>
                        </div>
                      ) : !isBusy ? (
                        <label className="mt-2 flex items-center justify-center gap-2 min-h-[44px] px-3 py-2.5 rounded-xl border border-dashed border-[var(--erp-border)] hover:border-[#C8A258] bg-[var(--erp-surface-2)]/50 text-xs font-semibold text-[var(--erp-text)] transition cursor-pointer">
                          {slot.docType === 'SHOP_PHOTO' || slot.docType === 'OWNER_PHOTO' ? (
                            <Camera className="w-4 h-4 text-[#C8A258]" />
                          ) : (
                            <Upload className="w-4 h-4 text-[#16366B] dark:text-[#C8A258]" />
                          )}
                          <span>{isHindi ? 'फ़ोटो / फ़ाइल चुनें' : 'Choose File / Photo'}</span>
                          <input
                            type="file"
                            accept={slot.accept}
                            className="hidden"
                            onChange={(e) => handleFileChange(slot.docType, e.target.files?.[0] || null, 'NEW')}
                          />
                        </label>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={kycConsentGiven}
                  onChange={(e) => setKycConsentGiven(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0B1528] rounded cursor-pointer shrink-0"
                />
                <span className="text-xs text-[var(--erp-text)] leading-relaxed">
                  {isHindi
                    ? 'मैं पुष्टि करता/करती हूँ कि ऊपर दिए गए सभी दुकान और KYC विवरण सही हैं तथा मैं मोनिका इंडस्ट्रीज को खाता सत्यापन हेतु इन दस्तावेजों के सुरक्षित प्रसंस्करण की सहमति देता/देती हूँ।'
                    : 'I confirm that all shop details and KYC documents are authentic, and I consent to Monika Industries securely verifying and storing them for partner onboarding.'}
                </span>
              </label>
            </div>
          )}

          {/* STEP 4: REVIEW BEFORE SUBMIT */}
          {step === 4 && (
            <div className="space-y-4 mi-animate-in">
              <div className="rounded-2xl border border-[var(--erp-border)] bg-[var(--erp-surface)] divide-y divide-[var(--erp-border)]">
                {/* Shop & Account summary */}
                <div className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--erp-muted)]">
                      {isHindi ? '1. दुकान व खाता विवरण' : '1. Shop & Account Details'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-semibold text-[#16366B] dark:text-[#C8A258] hover:underline cursor-pointer"
                    >
                      {isHindi ? 'संपादित करें' : 'Edit'}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'दुकान: ' : 'Shop: '}</span>
                      <span className="font-semibold text-[var(--erp-text)]">{shopName}</span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'मालिक: ' : 'Owner: '}</span>
                      <span className="font-semibold text-[var(--erp-text)]">{ownerName}</span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'मोबाइल: ' : 'Mobile: '}</span>
                      <span className="font-mono font-semibold text-[var(--erp-text)]">{phone}</span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'ईमेल: ' : 'Email: '}</span>
                      <span className="font-semibold text-[var(--erp-text)]">{email}</span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'श्रेणी: ' : 'Category: '}</span>
                      <span className="font-semibold text-[var(--erp-text)]">{businessType}</span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'पासवर्ड: ' : 'Password: '}</span>
                      <span className="font-semibold text-[#0D7A6F] dark:text-[#4CE0D2]">
                        {isHindi ? 'सेट किया गया (सुरक्षित)' : 'Configured (Encrypted)'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Village & Address summary */}
                <div className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--erp-muted)]">
                      {isHindi ? '2. गाँव व पता' : '2. Village & Address'}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="text-xs font-semibold text-[#16366B] dark:text-[#C8A258] hover:underline cursor-pointer"
                    >
                      {isHindi ? 'संपादित करें' : 'Edit'}
                    </button>
                  </div>
                  <div className="text-xs space-y-1">
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'गाँव (Village Master): ' : 'Village (Master): '}</span>
                      <span className="font-semibold text-[var(--erp-text)]">
                        {selectedVillage?.name} · PIN {pincode}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--erp-muted)]">{isHindi ? 'पता: ' : 'Address: '}</span>
                      <span className="font-medium text-[var(--erp-text)]">{address}</span>
                    </div>
                  </div>
                </div>

                {/* Documents summary */}
                <div className="p-4">
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--erp-muted)]">
                      {isHindi ? `3. अपलोड किए गए दस्तावेज (${uploadedDocsCount})` : `3. Uploaded Documents (${uploadedDocsCount})`}
                    </h4>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="text-xs font-semibold text-[#16366B] dark:text-[#C8A258] hover:underline cursor-pointer"
                    >
                      {isHindi ? 'संपादित करें' : 'Edit'}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {KYC_DOC_SLOTS.filter((s) => kycFiles[s.docType]).map((slot) => {
                      const f = kycFiles[slot.docType]!;
                      return (
                        <div
                          key={slot.docType}
                          className="flex items-center gap-2 p-2 rounded-lg border border-[var(--erp-border)] bg-[var(--erp-surface-2)]/60"
                        >
                          {f.mimeType.startsWith('image/') ? (
                            <img
                              src={f.dataUrl}
                              alt={slot.labelEn}
                              className="w-9 h-9 rounded-md object-cover shrink-0"
                            />
                          ) : (
                            <FileText className="w-7 h-7 text-[#16366B] dark:text-[#C8A258] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[var(--erp-text)] truncate">
                              {isHindi ? slot.labelHi : slot.labelEn}
                            </div>
                            <div className="text-[10px] text-[#0D7A6F] dark:text-[#4CE0D2]">
                              {isHindi ? 'संलग्न ✓' : 'Attached ✓'}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-[#0B1528]/5 dark:bg-white/5 border border-[var(--erp-border)] p-3 text-xs text-[var(--erp-muted)]">
                {isHindi
                  ? 'नोट: सबमिट करने के बाद आपका आवेदन "Pending Approval" स्थिति में रहेगा। Admin या अधिकृत Biller द्वारा स्वीकृति मिलने पर आपका खाता सक्रिय होगा।'
                  : 'Note: Upon submission your application enters Pending Approval. Your ordering access activates immediately after Admin or authorized Biller approval.'}
              </div>
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="flex items-center justify-between gap-3 pt-2">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((prev) => (prev > 1 ? ((prev - 1) as 1 | 2 | 3 | 4) : 1));
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] hover:bg-[var(--erp-surface-2)] text-[var(--erp-text)] text-sm font-semibold flex items-center gap-2 transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{isHindi ? 'पिछला' : 'Back'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToLogin}
                className="text-xs sm:text-sm font-semibold text-[var(--erp-muted)] hover:text-[var(--erp-text)] transition cursor-pointer"
              >
                {isHindi ? 'पहले से खाता है? लॉगिन करें' : 'Already registered? Login'}
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNextStep}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-sm font-semibold flex items-center gap-2 transition cursor-pointer shadow-sm"
              >
                <span>{isHindi ? 'आगे बढ़ें' : 'Continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinalSubmit()}
                className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0D7A6F] hover:bg-[#0B665D] text-white text-sm font-semibold flex items-center gap-2 transition cursor-pointer shadow-sm disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {submitting
                    ? isHindi
                      ? 'सबमिट हो रहा है...'
                      : 'Submitting...'
                    : isHindi
                    ? 'पंजीकरण सबमिट करें'
                    : 'Submit Registration'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: APPLICATION STATUS CHECKER */}
      {subTab === 'STATUS' && (
        <div className="space-y-4 mi-animate-in">
          <form onSubmit={handleCheckStatus} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                  {isHindi ? 'आवेदन कोड *' : 'Application Code *'}
                </label>
                <input
                  type="text"
                  value={statusCode}
                  onChange={(e) => setStatusCode(e.target.value.toUpperCase())}
                  placeholder="MI-RET-0001"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] font-mono text-sm uppercase focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                  {isHindi ? 'पंजीकृत मोबाइल नंबर *' : 'Registered Mobile Number *'}
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={statusPhone}
                  onChange={(e) => setStatusPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="98XXXXXXXX"
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] font-mono text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={statusLoading}
              className="w-full min-h-[46px] py-2.5 px-5 rounded-xl bg-[#0B1528] hover:bg-[#16366B] text-[#FAF8F4] text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${statusLoading ? 'animate-spin' : ''}`} />
              <span>{isHindi ? 'आवेदन स्थिति जांचें' : 'Check Application Status'}</span>
            </button>
          </form>

          {statusError && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{statusError}</span>
            </div>
          )}

          {statusResult && (
            <div className="rounded-2xl border border-[var(--erp-border)] bg-[var(--erp-surface)] p-5 space-y-3 mi-animate-in">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-[var(--erp-muted)]">{statusResult.retailerCode}</div>
                  <h4 className="text-base font-bold text-[var(--erp-text)] mt-0.5">{statusResult.shopName}</h4>
                  <p className="text-xs text-[var(--erp-muted)]">{statusResult.village}</p>
                </div>
                {statusResult.status === 'APPROVED' && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {isHindi ? 'स्वीकृत' : 'Approved'}
                  </span>
                )}
                {statusResult.status === 'PENDING_APPROVAL' && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold">
                    <Clock className="w-3.5 h-3.5" />
                    {isHindi ? 'स्वीकृति लंबित' : 'Pending Approval'}
                  </span>
                )}
                {(statusResult.status === 'REJECTED' || statusResult.status === 'BLOCKED') && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold">
                    <XCircle className="w-3.5 h-3.5" />
                    {isHindi ? 'अस्वीकृत' : 'Not Approved'}
                  </span>
                )}
              </div>

              {statusResult.status === 'APPROVED' && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-3.5 text-xs space-y-2">
                  <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                    {isHindi
                      ? 'बधाई हो! आपका दुकानदार खाता सक्रिय हो गया है।'
                      : 'Congratulations! Your shopkeeper account is approved and active.'}
                  </p>
                  {statusResult.loginId && (
                    <p className="text-[var(--erp-text)]">
                      {isHindi ? 'आपका Login ID: ' : 'Your Login ID: '}
                      <span className="font-mono font-bold">{statusResult.loginId}</span>
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={onGoToLogin}
                    className="mt-1 px-4 py-2 rounded-lg bg-[#0D7A6F] text-white font-semibold cursor-pointer"
                  >
                    {isHindi ? 'अभी लॉगिन करें →' : 'Sign In Now →'}
                  </button>
                </div>
              )}

              {statusResult.status === 'PENDING_APPROVAL' && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/25 p-3.5 text-xs text-[var(--erp-text)] space-y-1.5">
                  <p>
                    {isHindi
                      ? 'आपका आवेदन और KYC दस्तावेज अभी समीक्षा में हैं। स्वीकृति होते ही आप लॉगिन कर सकेंगे।'
                      : 'Your application and KYC documents are under review by Admin / Billing Desk. You will be notified once approved.'}
                  </p>
                  {statusResult.missingDocumentsRequested && statusResult.missingDocumentsRequested.length > 0 && (
                    <div className="pt-1">
                      <p className="font-semibold text-amber-800 dark:text-amber-200">
                        {isHindi ? 'बकाया दस्तावेज मांगे गए हैं: ' : 'Additional documents requested: '}
                        {statusResult.missingDocumentsRequested.join(', ')}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setReuploadCode(statusResult.retailerCode);
                          setReuploadPhone(statusPhone);
                          setSubTab('REUPLOAD');
                        }}
                        className="mt-2 px-3.5 py-1.5 rounded-lg bg-[#0B1528] text-[#FAF8F4] font-semibold cursor-pointer"
                      >
                        {isHindi ? 'बकाया KYC अपलोड करें →' : 'Upload Missing KYC →'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {(statusResult.status === 'REJECTED' || statusResult.status === 'BLOCKED') && (
                <div className="rounded-xl bg-rose-500/10 border border-rose-500/25 p-3.5 text-xs space-y-2">
                  <p className="font-semibold text-rose-800 dark:text-rose-200">
                    {isHindi ? 'कारण:' : 'Reason:'} {statusResult.rejectionReason}
                  </p>
                  <p className="text-[var(--erp-text)]">
                    {isHindi
                      ? 'अधिक जानकारी या पुनः सत्यापन के लिए कृपया मोनिका इंडस्ट्रीज सपोर्ट डेस्क से संपर्क करें या सही KYC दस्तावेज अपलोड करें।'
                      : 'For re-verification or assistance, upload updated KYC documents or contact Monika Industries Support.'}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: UPLOAD MISSING KYC DOCUMENTS */}
      {subTab === 'REUPLOAD' && (
        <form onSubmit={handleReuploadSubmit} className="space-y-4 mi-animate-in">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                {isHindi ? 'आवेदन कोड *' : 'Application Code *'}
              </label>
              <input
                type="text"
                value={reuploadCode}
                onChange={(e) => setReuploadCode(e.target.value.toUpperCase())}
                placeholder="MI-RET-0001"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] font-mono text-sm uppercase focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--erp-text)] mb-1.5">
                {isHindi ? 'पंजीकृत मोबाइल नंबर *' : 'Registered Mobile Number *'}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={reuploadPhone}
                onChange={(e) => setReuploadPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="98XXXXXXXX"
                className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] text-[var(--erp-text)] font-mono text-sm focus:outline-hidden focus:ring-2 focus:ring-[#16366B]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {KYC_DOC_SLOTS.map((slot) => {
              const f = reuploadFiles[slot.docType];
              return (
                <div
                  key={slot.docType}
                  className="p-3 rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[var(--erp-text)] truncate">
                      {isHindi ? slot.labelHi : slot.labelEn}
                    </div>
                    <div className="text-[11px] text-[var(--erp-muted)] truncate">
                      {f ? f.originalName : isHindi ? 'कोई फ़ाइल नहीं चुनी गई' : 'Not selected'}
                    </div>
                  </div>
                  <label className="px-3 py-1.5 rounded-lg bg-[var(--erp-surface-2)] hover:bg-[#0B1528] hover:text-[#FAF8F4] text-xs font-semibold text-[var(--erp-text)] transition cursor-pointer shrink-0">
                    {f ? (isHindi ? 'बदलें' : 'Change') : isHindi ? 'चुनें' : 'Select'}
                    <input
                      type="file"
                      accept={slot.accept}
                      className="hidden"
                      onChange={(e) => handleFileChange(slot.docType, e.target.files?.[0] || null, 'REUPLOAD')}
                    />
                  </label>
                </div>
              );
            })}
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--erp-text)] cursor-pointer">
            <input
              type="checkbox"
              checked={reuploadConsent}
              onChange={(e) => setReuploadConsent(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0B1528] cursor-pointer"
            />
            <span>
              {isHindi
                ? 'मैं इन दस्तावेजों को एन्क्रिप्टेड KYC सत्यापन हेतु सबमिट करने की सहमति देता/देती हूँ।'
                : 'I consent to submitting these documents for encrypted KYC verification.'}
            </span>
          </label>

          {reuploadErr && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{reuploadErr}</span>
            </div>
          )}
          {reuploadMsg && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{reuploadMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={reuploadLoading}
            className="w-full min-h-[46px] py-2.5 px-5 rounded-xl bg-[#0D7A6F] hover:bg-[#0B665D] text-white text-sm font-semibold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <Upload className="w-4 h-4" />
            <span>
              {reuploadLoading
                ? isHindi
                  ? 'अपलोड हो रहा है...'
                  : 'Uploading...'
                : isHindi
                ? 'KYC दस्तावेज अपलोड करें'
                : 'Upload KYC Documents'}
            </span>
          </button>
        </form>
      )}

      {/* Subtle Policy Notice */}
      <div className="pt-3 border-t border-[var(--erp-border)] text-[11px] text-[var(--erp-muted)] flex items-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-[#C8A258] shrink-0" />
        <span>
          {isHindi
            ? 'यह स्व-पंजीकरण केवल दुकानदारों के लिए है। कर्मचारी खाते केवल Admin द्वारा बनाए जाते हैं।'
            : 'Public self-registration is exclusively for Shopkeepers. Staff accounts are provisioned by Monika Industries Administration.'}
        </span>
      </div>
    </div>
  );
};
