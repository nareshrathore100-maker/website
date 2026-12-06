import React, { useEffect, useMemo, useState } from 'react';
import { ShieldCheck, Lock, Unlock, History, CheckCircle2, AlertTriangle, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { BillerPermissionKey, BillerWorkPermissionProfile } from '../../types';

const BILLER_PERMISSION_ITEMS: Array<{ key: BillerPermissionKey; label: string; desc: string }> = [
  { key: 'createBusyInvoiceRef', label: 'Create BUSY Invoice Reference', desc: 'BUSY बिल नंबर व राशि दर्ज करने का अधिकार' },
  { key: 'uploadBusyPdf', label: 'Upload BUSY Invoice PDF', desc: 'BUSY PDF अपलोड और संलग्न करने की अनुमति' },
  { key: 'directBilling', label: 'Direct Billing (Option B)', desc: 'पैकर से पहले या सीधे बिल तैयार करने की अनुमति' },
  { key: 'selfPacking', label: 'Self Packing (Option B)', desc: 'पैकर अनुपस्थित होने पर Biller द्वारा स्वयं माल पैक करने का अधिकार' },
  { key: 'submitPackingDetails', label: 'Packing Details Submit', desc: 'कार्टन/कट्टा/बैग/शॉर्टेज विवरण सबमिट करना' },
  { key: 'packingCorrectionRequest', label: 'Packing Correction Request', desc: 'पोस्ट-बिल पैकिंग संशोधन / BUSY नोट अनुरोध' },
  { key: 'deliveryAssignment', label: 'Delivery Assignment', desc: 'बिल व पैकिंग पूर्ण ऑर्डर को Delivery Boy को सौंपना' },
  { key: 'deliveryReassignment', label: 'Delivery Boy Reassignment', desc: 'एक Delivery Boy से दूसरे Delivery Boy को ऑर्डर ट्रांसफर करना' },
  { key: 'creditOrderHandling', label: 'Credit Customer Order Handling', desc: 'क्रेडिट लिमिट ओवर / ओवरड्यू ऑर्डर स्वीकृति व क्रेडिट नियम' },
  { key: 'paymentCollectionEntry', label: 'Payment Collection Entry & BUSY Sync', desc: 'डिलीवरी कलेक्शन एंट्री व BUSY वाउचर मिलान' },
  { key: 'viewDeliveryPending', label: 'Delivery Pending Orders View', desc: 'डिलीवरी पेंडिंग, री-शेड्यूल व होल्ड कतार देखना' },
  { key: 'paymentCollectionInstructions', label: 'Payment Collection Instructions', desc: 'डिलीवरी बॉय को नकद/आंशिक/क्रेडिट संग्रह निर्देश देना' },
  { key: 'deliveryDateModification', label: 'Delivery Date Modification', desc: 'अपेक्षित डिलीवरी तिथि व री-शेड्यूल अपडेट करना' },
  { key: 'deliveryExceptionApproval', label: 'Delivery OTP Exception Approval', desc: 'आपात स्थिति में OTP बाईपास / डिलीवरी अपवाद अनुमति' },
  { key: 'viewCentralCollections', label: 'Central Collection Management View', desc: 'Salesman और Delivery Boy कलेक्शन डैशबोर्ड व कैश हैंडओवर देखना' },
  { key: 'viewSalesmanOrdersMonitor', label: 'Salesman Orders & Monitoring View', desc: 'Salesman-wise ऑर्डर व कलेक्शन निगरानी देखना' },
  { key: 'viewProductStock', label: 'View Product Stock Quantities', desc: 'कैटलॉग व बिलिंग में गोदाम स्टॉक संख्या देखना' },
  { key: 'viewProductRates', label: 'View Product Rates & MRP', desc: 'प्रोडक्ट सेलिंग रेट व MRP देखना' },
  { key: 'allocatePayments', label: 'Multi-Invoice Payment Allocation', desc: 'एक पेमेंट को एक से अधिक इनवॉइस में बांटना (Adjust)' },
  { key: 'verifyCollections', label: 'Verify UPI/Bank/Cheque & Cash Handover', desc: 'UTR, बैंक ट्रांसफर, चेक क्लियरिंग व कैश हैंडओवर सत्यापित करना' },
  { key: 'manageAreasBeatsVillages', label: 'Manage Areas, Beats & Villages', desc: 'नया एरिया, बीट व गाँव बनाने, एडिट करने व स्टेटस बदलने का अधिकार' },
  { key: 'assignSalesmanArea', label: 'Assign Areas/Beats/Villages to Salesman', desc: 'सेल्समैन को संपूर्ण एरिया या चुने हुए बीट/गाँव आवंटित करने का अधिकार' },
  { key: 'assignDeliveryBoys', label: 'Manage Delivery Boys & Routes', desc: 'डिलीवरी बॉय जोड़ने, रूट तय करने व बल्क ऑर्डर असाइन करने का अधिकार' },
  { key: 'verifyCashHandover', label: 'Verify Daily Delivery Closing & Cash Handover', desc: 'डिलीवरी बॉय की दैनिक क्लोज़िंग व कैश हैंडओवर सत्यापित/री-ओपन करना' },
  { key: 'bulkShopImport', label: 'Bulk Shopkeeper Excel/CSV Import', desc: 'दुकानदारों की एक्सेल/CSV फाइल से बल्क इम्पोर्ट करने का अधिकार' },
  { key: 'bulkItemImport', label: 'Bulk Item / Product Excel/CSV Import', desc: 'उत्पाद मास्टर की एक्सेल/CSV फाइल से बल्क इम्पोर्ट करने का अधिकार' },
  { key: 'openingBalanceManage', label: 'Manage Shopkeeper Opening Balance', desc: 'दुकानदारों का ओपनिंग बैलेंस दर्ज या अपडेट करने का अधिकार' },
  { key: 'manageRetailerApprovals', label: 'Verify & Approve Shopkeeper KYC / Village', desc: 'नए दुकानदार पंजीकरण, गाँव सत्यापन व KYC स्वीकृति/अस्वीकृति का अधिकार' },
  { key: 'verifyShopkeeperPayments', label: 'Verify Shopkeeper Online / Invoice Payments', desc: 'दुकानदार द्वारा भेजे गए UTR, UPI, बैंक ट्रांसफर व चेक भुगतान सत्यापित करना' },
  { key: 'manageBankingUpi', label: 'Manage Company Bank Accounts & UPI QR', desc: 'फर्म के बैंक खाते, UPI QR कोड व भुगतान माध्यम जोड़ने/बदलने का विशेष अधिकार' },
  { key: 'viewLiveTracking', label: 'Live Tracking & Employee Activity Monitoring', desc: 'Salesman व Delivery Boy की लाइव GPS लोकेशन और दैनिक कार्य गतिविधि देखने का अधिकार' },
  { key: 'resetShopkeeperPasswords', label: 'Reset Shopkeeper Passwords & Account Access', desc: 'दुकानदार पासवर्ड रीसेट लिंक/अस्थायी पासवर्ड जारी करने व खाता चालू/बंद करने का अधिकार' },
  { key: 'takeOverPacking', label: 'Take Over / Unassign Live Packing', desc: 'पैकर की चल रही पैकिंग को अपने हाथ में लेने या रीअसाइन करने का अधिकार' },
  { key: 'verifyDailyCollectionClosing', label: 'Verify Salesman/Staff Daily Collection Closing', desc: 'सेल्समैन द्वारा जमा किए गए दैनिक कैश व ऑनलाइन कलेक्शन क्लोज़िंग को सत्यापित करना' },
  { key: 'reopenClosedDayClosing', label: 'Reopen Closed Daily Closing', desc: 'बंद/सत्यापित डे-क्लोज़िंग को सुधार हेतु पुनः खोलने का उच्च अधिकार' },
  { key: 'viewPaymentControlCentre', label: 'Payment & Collection Control Centre Access', desc: '15 KPI, सभी भुगतान, गेटवे व कलेक्शन एक्सपोर्ट/PDF रिपोर्ट्स देखने का अधिकार' },
  { key: 'manageEmployeeKyc', label: 'Verify Employee KYC & Identity Documents', desc: 'Salesman, Packer व Delivery Boy के KYC दस्तावेज जांचने व अप्रूव करने का अधिकार' },
  { key: 'manageEmployeeTerms', label: 'Manage Role-Based Employee Terms', desc: 'स्टाफ नियम व शर्तें तथा अनुपालन मैट्रिक्स देखने का अधिकार' },
  { key: 'manageStockInward', label: 'Stock Inward & Purchase Rate Entry', desc: 'स्टॉक आवक, क्रय दर और बिक्री दर प्रविष्टि का अधिकार (स्वीकृति Admin के पास)' },
  { key: 'editStockInwardDateTime', label: 'Edit Stock Inward Entry Date & Time', desc: 'स्टॉक आवक की स्वचालित तिथि/समय संपादित करने का विशेष अधिकार' },
  { key: 'viewProfitAndLoss', label: 'View Profit & Loss Report', desc: 'क्रय लागत, सकल लाभ व शुद्ध लाभ (P&L) देखने का गोपनीय अधिकार' },
  { key: 'manageDayBook', label: 'Manage Biller Day Book', desc: 'ओपनिंग कैश पुष्टि, नकद व ऑनलाइन (UPI/बैंक) प्रविष्टि दर्ज करने का अधिकार' },
  { key: 'submitOfficeClosing', label: 'Submit Consolidated Office Closing', desc: 'दैनिक समेकित कार्यालय क्लोज़िंग रिपोर्ट तैयार व सबमिट करने का अधिकार' },
  { key: 'viewReportHistory', label: 'Access Permanent Report History', desc: 'सुरक्षित दैनिक रिपोर्ट्स, हैंडओवर रसीद और PDF/प्रिंट इतिहास देखने का अधिकार' },
  { key: 'verifyExternalUpi', label: 'Verify External / Invoice QR UPI Payments', desc: 'डिलीवरी बॉय द्वारा भेजे गए UTR / एक्सटर्नल UPI को Approve/Reject करने का अधिकार' },
  { key: 'exportDeliveryReports', label: 'Export Daily Delivery & Handover Reports', desc: 'दैनिक डिलीवरी रिपोर्ट A/B/C को PDF/Excel में एक्सपोर्ट व आर्काइव करने का अधिकार' },
  { key: 'addProduct', label: 'Add New Product', desc: 'प्रोडक्ट मास्टर में नया प्रोडक्ट जोड़ने का अधिकार' },
  { key: 'editProduct', label: 'Edit Product Details', desc: 'प्रोडक्ट नाम, पैकिंग, कंपनी व अन्य विवरण संपादित करने का अधिकार' },
  { key: 'toggleProductVisibility', label: 'Hide / Show Product (Visibility)', desc: 'प्रोडक्ट को दुकानदार/सेल्समैन के लिए Hide/Show करने का अधिकार' },
  { key: 'markOutOfStock', label: 'Mark Product Out of Stock / Available', desc: 'प्रोडक्ट को उपलब्ध या स्टॉक समाप्त (Out of Stock) करने का अधिकार' },
  { key: 'manageCompanies', label: 'Create / Edit Company Master', desc: 'नई कंपनी जोड़ने, लोगो व नाम अपडेट करने का अधिकार' },
  { key: 'adjustStock', label: 'Manual Stock Add / Less Adjustment', desc: 'प्रोडक्ट स्टॉक में कारण सहित Add/Less समायोजन का अधिकार' },
  { key: 'overrideSortLock', label: 'Override Sort Sequence Lock', desc: 'लॉक होने के बावजूद कंपनी/प्रोडक्ट क्रम बदलने का अधिकार' },
  { key: 'createAccountAdjustment', label: 'Shopkeeper Account Adjustment', desc: 'दुकानदार खाते में छूट/क्रेडिट/डेबिट/कम-अधिक समायोजन का अधिकार' },
  { key: 'reassignStuckPacking', label: 'Reassign Held / Stuck Packing', desc: 'केवल होल्ड या अटकी पैकिंग को दूसरे पैकर को सौंपने का अधिकार' },
];

const buildDefaultProfile = (userId: string): BillerWorkPermissionProfile => {
  const isPrimary = userId === 'u-biller-1';
  return {
    createBusyInvoiceRef: isPrimary,
    uploadBusyPdf: isPrimary,
    directBilling: isPrimary,
    selfPacking: isPrimary,
    submitPackingDetails: isPrimary,
    packingCorrectionRequest: isPrimary,
    deliveryAssignment: isPrimary,
    deliveryReassignment: isPrimary,
    creditOrderHandling: isPrimary,
    paymentCollectionEntry: isPrimary,
    viewDeliveryPending: true,
    paymentCollectionInstructions: isPrimary,
    deliveryDateModification: isPrimary,
    deliveryExceptionApproval: isPrimary,
    viewCentralCollections: isPrimary,
    viewSalesmanOrdersMonitor: isPrimary,
    viewProductStock: isPrimary,
    viewProductRates: true,
    allocatePayments: isPrimary,
    verifyCollections: isPrimary,
    takeOverPacking: isPrimary,
    verifyDailyCollectionClosing: isPrimary,
    reopenClosedDayClosing: false,
    manageAreasBeatsVillages: isPrimary,
    assignSalesmanArea: isPrimary,
    assignDeliveryBoys: isPrimary,
    verifyCashHandover: isPrimary,
    bulkShopImport: isPrimary,
    bulkItemImport: isPrimary,
    openingBalanceManage: isPrimary,
    manageRetailerApprovals: isPrimary,
    verifyShopkeeperPayments: isPrimary,
    manageBankingUpi: false,
    viewLiveTracking: isPrimary,
    resetShopkeeperPasswords: isPrimary,
    viewPaymentControlCentre: isPrimary,
    manageEmployeeKyc: isPrimary,
    manageEmployeeTerms: false,
    manageStockInward: true,
    editStockInwardDateTime: false,
    viewProfitAndLoss: false,
    manageDayBook: true,
    submitOfficeClosing: true,
    viewReportHistory: true,
    verifyExternalUpi: isPrimary,
    exportDeliveryReports: true,
    addProduct: isPrimary,
    editProduct: isPrimary,
    toggleProductVisibility: isPrimary,
    markOutOfStock: isPrimary,
    manageCompanies: isPrimary,
    adjustStock: isPrimary,
    overrideSortLock: false,
    createAccountAdjustment: isPrimary,
    reassignStuckPacking: isPrimary,
    disabledReasons: {},
  };
};

export const AdminBillerPermissionsTab: React.FC = () => {
  const { users, companySettings, billerPermissionAudits, updateBillerWorkPermissions, updateCompanySettings } = useApp();
  const billers = useMemo(() => users.filter(u => u.role === 'BILLER'), [users]);
  const [selectedBillerId, setSelectedBillerId] = useState<string>(() => billers[0]?.id || 'u-biller-1');

  const selectedBiller = billers.find(b => b.id === selectedBillerId) || billers[0];

  const [permState, setPermState] = useState<BillerWorkPermissionProfile>(() =>
    selectedBiller?.billerPermissions
      ? { ...buildDefaultProfile(selectedBiller.id), ...selectedBiller.billerPermissions }
      : buildDefaultProfile(selectedBiller?.id || 'u-biller-1')
  );
  const [generalDisabledReason, setGeneralDisabledReason] = useState(selectedBiller?.billerPermissions?.disabledReason || '');
  const [changeReason, setChangeReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [adjLimit, setAdjLimit] = useState<number>(companySettings.accountAdjustmentApprovalLimit ?? 2000);
  const [sortLocked, setSortLocked] = useState<boolean>(Boolean(companySettings.sortSequenceLocked));
  const [savingGlobal, setSavingGlobal] = useState(false);

  useEffect(() => {
    setAdjLimit(companySettings.accountAdjustmentApprovalLimit ?? 2000);
    setSortLocked(Boolean(companySettings.sortSequenceLocked));
  }, [companySettings.accountAdjustmentApprovalLimit, companySettings.sortSequenceLocked]);

  useEffect(() => {
    if (!selectedBiller) return;
    setPermState(
      selectedBiller.billerPermissions
        ? { ...buildDefaultProfile(selectedBiller.id), ...selectedBiller.billerPermissions }
        : buildDefaultProfile(selectedBiller.id)
    );
    setGeneralDisabledReason(selectedBiller.billerPermissions?.disabledReason || '');
    setChangeReason('');
  }, [selectedBiller?.id, selectedBiller?.billerPermissions]);

  const billerAudits = useMemo(
    () => billerPermissionAudits.filter(a => !selectedBiller || a.billerId === selectedBiller.id),
    [billerPermissionAudits, selectedBiller]
  );

  const handleToggle = (key: BillerPermissionKey) => {
    setPermState(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSaveGlobalControls = async () => {
    setSavingGlobal(true);
    await updateCompanySettings({
      accountAdjustmentApprovalLimit: Math.max(0, Number(adjLimit || 0)),
      sortSequenceLocked: sortLocked,
    });
    setSavingGlobal(false);
    setStatusMsg({ type: 'ok', text: 'Global Account Adjustment Threshold & Sort Lock updated!' });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBiller) return;
    setSaving(true);
    setStatusMsg(null);
    const res = await updateBillerWorkPermissions(selectedBiller.id, {
      permissions: permState,
      disabledReason: generalDisabledReason.trim() || undefined,
      disabledReasons: permState.disabledReasons,
      reason: changeReason.trim() || `Admin updated work permissions for ${selectedBiller.name}`,
    });
    setSaving(false);
    if (!res.success) {
      setStatusMsg({ type: 'err', text: res.error || 'Permission save failed' });
      return;
    }
    setStatusMsg({ type: 'ok', text: `${selectedBiller.name} (${selectedBiller.employeeId || selectedBiller.id}) के Biller अधिकार सफलतापूर्वक अपडेट हो गए!` });
    setChangeReason('');
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-700" />
              <span>Biller Work Permissions (प्रति-बिलर स्वतंत्र अधिकार नियंत्रण)</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              प्रत्येक Biller ID के लिए Direct Billing, Self-Packing, Product Master, Account Adjustments व Sort Override अधिकार अलग-अलग Enable/Disable करें।
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedBiller?.id || ''}
              onChange={e => setSelectedBillerId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-300 bg-slate-50 font-bold text-slate-900"
            >
              {billers.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name} ({b.employeeId || b.id})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Global Threshold & Sort Lock */}
        <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/50 flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Account Adjustment Admin Approval Threshold (₹)</label>
              <input
                type="number"
                min={0}
                value={adjLimit}
                onChange={e => setAdjLimit(Number(e.target.value || 0))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono"
              />
            </div>
            <div className="flex items-center gap-3 pt-4">
              <label className="inline-flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sortLocked}
                  onChange={e => setSortLocked(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span>Lock Company & Product Custom Sort Sequence</span>
              </label>
            </div>
          </div>
          <button
            type="button"
            disabled={savingGlobal}
            onClick={handleSaveGlobalControls}
            className="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold cursor-pointer shrink-0"
          >
            {savingGlobal ? 'Saving...' : 'Save Global Controls'}
          </button>
        </div>

        {statusMsg && (
          <div
            className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
              statusMsg.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {statusMsg.type === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
            <span>{statusMsg.text}</span>
          </div>
        )}

        {selectedBiller && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {BILLER_PERMISSION_ITEMS.map(item => {
                const enabled = Boolean(permState[item.key]);
                return (
                  <div
                    key={item.key}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      enabled ? 'border-slate-200 bg-slate-50/70' : 'border-rose-200 bg-rose-50/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-bold text-slate-900">{item.label}</p>
                        <p className="text-[11px] text-slate-500">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggle(item.key)}
                        className={`px-3 py-1 rounded-lg font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                          enabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-rose-600 text-white'
                        }`}
                      >
                        {enabled ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        <span>{enabled ? 'Enabled' : 'Disabled'}</span>
                      </button>
                    </div>
                    {!enabled && (
                      <input
                        type="text"
                        value={permState.disabledReasons?.[item.key] || ''}
                        onChange={e =>
                          setPermState(prev => ({
                            ...prev,
                            disabledReasons: { ...(prev.disabledReasons || {}), [item.key]: e.target.value },
                          }))
                        }
                        placeholder="Reason visible to Biller when disabled..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white text-[11px]"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block font-bold text-slate-700 mb-1">General Disabled Notice (Optional)</label>
                <input
                  type="text"
                  value={generalDisabledReason}
                  onChange={e => setGeneralDisabledReason(e.target.value)}
                  placeholder="उदा. ट्रेनिंग अवधि में Self-Packing व Reassignment बंद है"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Admin Audit Change Note *</label>
                <input
                  type="text"
                  required
                  value={changeReason}
                  onChange={e => setChangeReason(e.target.value)}
                  placeholder="अधिकार बदलने का कारण लिखें..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-indigo-900 disabled:opacity-50 text-white font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : `Save Permissions for ${selectedBiller.name}`}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Audit History */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
        <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" />
          <span>Biller Permission Audit Log ({billerAudits.length})</span>
        </h3>
        {billerAudits.length === 0 ? (
          <p className="text-slate-400 py-4">अभी कोई Biller Permission बदलाव रिकॉर्ड नहीं है।</p>
        ) : (
          <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
            {billerAudits.slice(0, 20).map(a => (
              <div key={a.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{a.billerName}</span>
                  <span className="font-mono text-[11px] text-indigo-700 ml-2">{a.permissionKey}</span>
                  <span className="ml-2 text-slate-600">
                    ({String(a.previousValue)} → <strong>{String(a.newValue)}</strong>)
                  </span>
                  <p className="text-[11px] text-slate-500">Reason: {a.reason} · By {a.actorName}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {new Date(a.timestamp).toLocaleString('en-IN')}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
