import React, { useState } from 'react';
import { X, Store, ShieldCheck, CheckCircle2, FileText, Upload } from 'lucide-react';
import { Retailer } from '../../types';
import { useApp } from '../../context/AppContext';
import { SafeImage } from '../common/SafeImage';

interface ShopkeeperProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  retailer: Retailer;
}

export const ShopkeeperProfileModal: React.FC<ShopkeeperProfileModalProps> = ({
  isOpen,
  onClose,
  retailer,
}) => {
  const { requestProfileEdit, shopkeeperRestrictions, publicVillages, villages, language } = useApp();
  const isHindi = language === 'hi';
  const todayStr = new Date().toISOString().slice(0, 10);
  const profileRestriction = shopkeeperRestrictions.find(
    (r) =>
      r.retailerId === retailer.id &&
      r.isActive &&
      (!r.expiryDate || r.expiryDate >= todayStr) &&
      (r.rightKey === 'PROFILE_EDITING' || r.rightKey === 'ACCOUNT_RESTRICTED')
  );

  const masterVillages = villages.length > 0 ? villages.filter((v) => v.isActive !== false) : publicVillages;

  const [shopName, setShopName] = useState(retailer.shopName || '');
  const [ownerName, setOwnerName] = useState(retailer.ownerName || '');
  const [phone, setPhone] = useState(retailer.phone || '');
  const [whatsappNumber, setWhatsappNumber] = useState(retailer.whatsappNumber || '');
  const [alternatePhone, setAlternatePhone] = useState(retailer.alternatePhone || '');
  const [email, setEmail] = useState(retailer.email || '');
  const [address, setAddress] = useState(retailer.address || '');
  const [villageId, setVillageId] = useState(retailer.villageId || '');
  const [village, setVillage] = useState(retailer.village || '');
  const [tehsil, setTehsil] = useState(retailer.tehsil || '');
  const [district, setDistrict] = useState(retailer.district || '');
  const [stateName, setStateName] = useState(retailer.state || 'Uttar Pradesh');
  const [pincode, setPincode] = useState(retailer.pincode || '');
  const [gstNumber, setGstNumber] = useState(retailer.gstNumber || '');
  const [businessType, setBusinessType] = useState(retailer.businessType || 'Retail Kirana Store');
  const [billingName, setBillingName] = useState(retailer.billingName || retailer.shopName);
  const [billingAddress, setBillingAddress] = useState(retailer.billingAddress || retailer.address);
  const [deliveryAddress, setDeliveryAddress] = useState(retailer.deliveryAddress || retailer.address);
  const [upiId, setUpiId] = useState(retailer.upiId || '');
  const [fssaiNumber, setFssaiNumber] = useState(retailer.fssaiNumber || '');
  const [reason, setReason] = useState('');
  const [supportingDocUrl, setSupportingDocUrl] = useState<string | undefined>(undefined);
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSupportingDocUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (profileRestriction) return;
    await requestProfileEdit(retailer.id, {
      shopName,
      ownerName,
      phone,
      whatsappNumber,
      alternatePhone,
      email,
      address,
      village,
      tehsil,
      district,
      state: stateName,
      pincode,
      gstNumber,
      businessType,
      billingName,
      billingAddress,
      deliveryAddress,
      upiId,
      fssaiNumber,
      reason: reason || 'Shop profile correction',
      supportingDocUrl,
      requestedAt: new Date().toISOString(),
    });
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-6">
        <div className="bg-slate-900 p-5 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <SafeImage
              src={retailer.photoUrl}
              alt={retailer.shopName}
              company={retailer.shopName}
              className="w-11 h-11 rounded-xl object-cover border border-slate-700"
            />
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                {retailer.retailerCode || retailer.id} · Masked KYC Protected
              </span>
              <h2 className="text-base font-bold">{retailer.shopName}</h2>
              <p className="text-xs text-slate-300">
                {isHindi ? 'प्रोफाइल व बदलाव अनुरोध (Admin Approval Workflow)' : 'Profile & Edit Approval Request'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 max-h-[78vh] overflow-y-auto text-xs">
          {profileRestriction && (
            <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 space-y-1">
              <p className="font-bold">
                {isHindi ? 'प्रोफाइल एडिट सुविधा अस्थायी रूप से बंद है' : 'Profile Editing Disabled'}
              </p>
              <p>{profileRestriction.reason}</p>
              {profileRestriction.expiryDate && (
                <p className="text-[11px] font-mono">Valid till: {profileRestriction.expiryDate}</p>
              )}
            </div>
          )}

          {savedSuccess && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-emerald-800 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isHindi ? 'बदलाव अनुरोध एडमिन/बिलर के पास भेज दिया गया!' : 'Edit request submitted for approval!'}</span>
            </div>
          )}

          {retailer.pendingEditRequest && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900">
              <p className="font-bold">पिछला अनुरोध अभी Pending Approval में है:</p>
              <p className="text-[11px]">
                Requested: {retailer.pendingEditRequest.shopName} ({retailer.pendingEditRequest.reason || 'Update'})
              </p>
              {retailer.pendingEditRequest.salesmanRecommendation && (
                <p className="text-[11px] font-semibold text-blue-800 mt-1">
                  Salesman Recommendation: {retailer.pendingEditRequest.salesmanRecommendation}
                </p>
              )}
            </div>
          )}

          {/* Masked KYC Read-Only Overview */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Masked PAN</span>
              <span className="font-mono font-bold text-slate-900">{retailer.panCard || 'Not Set'}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">Masked Aadhaar</span>
              <span className="font-mono font-bold text-slate-900">{retailer.aadharCard || 'Not Set'}</span>
            </div>
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase block">GST Registration</span>
              <span className="font-mono font-bold text-slate-900">{retailer.gstNumber || 'UNREGISTERED'}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Shop Name</label>
              <input type="text" value={shopName} onChange={(e) => setShopName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Owner Name</label>
              <input type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Mobile Number (Admin Final Approval)</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">WhatsApp / Alternate Number</label>
              <div className="grid grid-cols-2 gap-2">
                <input type="tel" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)} placeholder="WhatsApp" className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
                <input type="tel" value={alternatePhone} onChange={(e) => setAlternatePhone(e.target.value)} placeholder="Alternate" className="w-full px-2.5 py-2 border border-slate-300 rounded-lg" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">GST Number (Admin Final Approval)</label>
              <input type="text" value={gstNumber} onChange={(e) => setGstNumber(e.target.value.toUpperCase())} className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Business Type</label>
              <input type="text" value={businessType} onChange={(e) => setBusinessType(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Billing Name</label>
              <input type="text" value={billingName} onChange={(e) => setBillingName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Delivery Address</label>
              <input type="text" value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Complete Address & Billing Address</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg mb-2" />
            <input type="text" value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} placeholder="Billing Address" className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <select
              value={villageId || ''}
              onChange={(e) => {
                const chosen = masterVillages.find((mv) => mv.id === e.target.value);
                if (chosen) {
                  setVillageId(chosen.id);
                  setVillage(chosen.name);
                  if (chosen.tehsil) setTehsil(chosen.tehsil);
                  if (chosen.district) setDistrict(chosen.district);
                  if (chosen.pincode) setPincode(chosen.pincode);
                }
              }}
              className="px-2.5 py-2 border border-slate-300 rounded-lg"
            >
              <option value="">{village || 'Select Village *'}</option>
              {masterVillages.map((mv) => (
                <option key={mv.id} value={mv.id}>{mv.name}</option>
              ))}
            </select>
            <input type="text" value={tehsil} onChange={(e) => setTehsil(e.target.value)} placeholder="Tehsil" className="px-2.5 py-2 border border-slate-300 rounded-lg" />
            <input type="text" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" className="px-2.5 py-2 border border-slate-300 rounded-lg" />
            <input type="text" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="State" className="px-2.5 py-2 border border-slate-300 rounded-lg" />
            <input type="text" maxLength={6} value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))} placeholder="PIN" className="px-2.5 py-2 border border-slate-300 rounded-lg" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">FSSAI License</label>
              <input type="text" value={fssaiNumber} onChange={(e) => setFssaiNumber(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">UPI ID</label>
              <input type="text" value={upiId} onChange={(e) => setUpiId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
            <label className="block font-bold text-blue-950">
              {isHindi ? 'बदलाव का कारण (Reason for Change) *' : 'Reason for Change *'}
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="उदा. नई दुकान शिफ्ट हुई / GST अपग्रेड"
              className="w-full px-3 py-2 rounded-lg border border-blue-200 bg-white"
            />
            <div className="flex items-center gap-2 pt-1">
              <Upload className="w-3.5 h-3.5 text-blue-800" />
              <span className="text-[11px] font-semibold text-blue-900">Supporting Document (Optional):</span>
              <input type="file" accept="image/*,.pdf" onChange={handleFile} className="text-[11px]" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 font-semibold text-slate-700 cursor-pointer">
              Cancel
            </button>
            <button
              type="submit"
              disabled={Boolean(profileRestriction)}
              className="px-5 py-2 rounded-lg bg-slate-900 hover:bg-blue-900 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isHindi ? 'एडमिन स्वीकृति हेतु भेजें' : 'Submit Edit Request'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
