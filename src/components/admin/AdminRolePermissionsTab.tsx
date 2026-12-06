import React, { useState } from 'react';
import {
  Store,
  Briefcase,
  Package,
  FileText,
  Truck,
  CheckCircle2,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { RolePermissions } from '../../types';
import { DEFAULT_COMPANY_SETTINGS } from '../../data/mockData';

export const AdminRolePermissionsTab: React.FC = () => {
  const { companySettings, updateRolePermissions } = useApp();
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const perms: RolePermissions = {
    ...DEFAULT_COMPANY_SETTINGS.rolePermissions!,
    ...(companySettings.rolePermissions || {}),
  };

  const handleToggle = async (key: keyof RolePermissions, label: string) => {
    const nextVal = !perms[key];
    await updateRolePermissions({ [key]: nextVal });
    setSavedBanner(`"${label}" अब ${nextVal ? 'चालू (Allowed)' : 'बंद (Restricted)'} कर दिया गया है`);
    setTimeout(() => setSavedBanner(null), 2500);
  };

  const applyPreset = async (mode: 'STRICT' | 'FLEXIBLE' | 'DEFAULT') => {
    if (mode === 'STRICT') {
      await updateRolePermissions({
        retailerCanSelfOrder: true,
        retailerCanViewStock: false,
        retailerCanRequestEdit: true,
        retailerBlockAboveCreditLimit: true,
        retailerShowPackageCount: false,
        salesmanCanBookAboveCredit: false,
        salesmanCanGiveDiscount: false,
        salesmanCanAddRetailer: false,
        salesmanCanCollectCash: true,
        salesmanCanViewRates: false,
        salesmanCanViewAllShops: false,
        salesmanCanViewFinancialDetails: false,
        productiveVisitRule: 'ORDER_AND_PAYMENT',
        packerCanMarkOutOfStock: true,
        packerRequireNagCount: true,
        packerCanAddItems: true,
        packerCanRemoveItemsDuringPacking: false,
        packerRequireApprovalForAdd: true,
        packerRequireApprovalForIncrease: true,
        packerRequireApprovalForReplacement: true,
        packerCanHoldAndPartialDispatch: true,
        billerCanEditRates: false,
        billerCanCancelOrder: false,
        billerCanBypassPacking: false,
        billerCanApproveRetailers: false,
        billerCanManagePasswords: false,
        billerCanChangeProductAvailability: false,
        billerCanApprovePackingChanges: false,
        billerCanCreatePhoneOrder: true,
        billerCanEditBills: false,
        billerRequireAdminApprovalForBillEdit: true,
        billerCanCorrectPayments: false,
        billerCanApprovePayments: false,
        billerRequireAdminApprovalForLargePayment: true,
        billerPaymentApprovalThreshold: 5000,
        billerCanTempLockOrders: false,
        billerCanFullLockAccounts: false,
        billerCanSendNotices: true,
        billerCanAssignDelivery: true,
        billerCanManageProducts: false,
        billerRequireAdminApprovalForPriceChange: true,
        billerCanManageComplaints: true,
        billerCanViewSalesmanMonitor: true,
        billerCanViewPackerMonitor: true,
        billerCanViewDeliveryMonitor: true,
        billerCanViewLiveTracking: false,
        billerCanVerifyKyc: false,
        billerCanVerifyEmployeeKyc: false,
        billerCanViewPaymentControlCentre: false,
        billerCanResetShopkeeperPasswords: false,
        deliveryCanCollectPayment: true,
        deliveryCanLogReturn: true,
        deliveryRequirePhotoProof: true,
      });
      setSavedBanner('कड़ा नियंत्रण मोड (Strict Admin Control) सक्रिय किया गया');
    } else if (mode === 'FLEXIBLE') {
      await updateRolePermissions({
        retailerCanSelfOrder: true,
        retailerCanViewStock: false,
        retailerCanRequestEdit: true,
        retailerBlockAboveCreditLimit: false,
        retailerShowPackageCount: true,
        salesmanCanBookAboveCredit: true,
        salesmanCanGiveDiscount: true,
        salesmanCanAddRetailer: true,
        salesmanCanCollectCash: true,
        salesmanCanViewRates: true,
        salesmanCanViewAllShops: true,
        salesmanCanViewFinancialDetails: true,
        productiveVisitRule: 'ORDER_OR_PAYMENT',
        packerCanMarkOutOfStock: true,
        packerRequireNagCount: true,
        packerCanAddItems: true,
        packerCanRemoveItemsDuringPacking: true,
        packerRequireApprovalForAdd: false,
        packerRequireApprovalForIncrease: false,
        packerRequireApprovalForReplacement: false,
        packerCanHoldAndPartialDispatch: true,
        billerCanEditRates: true,
        billerCanCancelOrder: true,
        billerCanBypassPacking: true,
        billerCanApproveRetailers: true,
        billerCanManagePasswords: true,
        billerCanChangeProductAvailability: true,
        billerCanApprovePackingChanges: true,
        billerCanCreatePhoneOrder: true,
        billerCanEditBills: true,
        billerRequireAdminApprovalForBillEdit: false,
        billerCanCorrectPayments: true,
        billerCanApprovePayments: true,
        billerRequireAdminApprovalForLargePayment: false,
        billerPaymentApprovalThreshold: 25000,
        billerCanTempLockOrders: true,
        billerCanFullLockAccounts: true,
        billerCanSendNotices: true,
        billerCanAssignDelivery: true,
        billerCanManageProducts: true,
        billerRequireAdminApprovalForPriceChange: false,
        billerCanManageComplaints: true,
        billerCanViewSalesmanMonitor: true,
        billerCanViewPackerMonitor: true,
        billerCanViewDeliveryMonitor: true,
        billerCanViewLiveTracking: true,
        billerCanVerifyKyc: true,
        billerCanVerifyEmployeeKyc: true,
        billerCanViewPaymentControlCentre: true,
        billerCanResetShopkeeperPasswords: true,
        deliveryCanCollectPayment: true,
        deliveryCanLogReturn: true,
        deliveryRequirePhotoProof: false,
      });
      setSavedBanner('तेज़ फील्ड मोड (Open Operations Mode) सक्रिय किया गया');
    } else {
      await updateRolePermissions(DEFAULT_COMPANY_SETTINGS.rolePermissions!);
      setSavedBanner('डिफ़ॉल्ट कंपनी परमिशन नीति रीस्टोर की गई');
    }
    setTimeout(() => setSavedBanner(null), 3000);
  };

  const groups: {
    roleTitle: string;
    subtitle: string;
    icon: any;
    accent: string;
    items: { key: keyof RolePermissions; label: string; desc: string }[];
  }[] = [
    {
      roleTitle: 'दुकानदार पोर्टल अधिकार (Shopkeeper)',
      subtitle: 'सेल्फ आर्डर, स्टॉक गोपनीयता व क्रेडिट नियंत्रण',
      icon: Store,
      accent: 'text-teal-700',
      items: [
        {
          key: 'retailerCanSelfOrder',
          label: 'स्वयं पोर्टल से आर्डर लगाने का अधिकार',
          desc: 'बंद करने पर दुकानदार खुद आर्डर नहीं लगा सकेगा, केवल सेल्समैन ही आर्डर लेगा',
        },
        {
          key: 'retailerCanViewStock',
          label: 'गोदाम स्टॉक दृश्यता (गोपनीयता नियंत्रण)',
          desc: 'डिफ़ॉल्ट रूप से बंद — दुकानदार को गोदाम की पेटी संख्या नहीं दिखाई जाएगी',
        },
        {
          key: 'retailerCanRequestEdit',
          label: 'प्रोफाइल बदलाव अनुरोध भेजने की अनुमति',
          desc: 'दुकानदार एडमिन/सेल्समैन अनुमोदन के लिए पता/GST/फोन अपडेट रिक्वेस्ट भेज सकेगा',
        },
        {
          key: 'retailerBlockAboveCreditLimit',
          label: 'क्रेडिट लिमिट पार होने पर आर्डर रोकें',
          desc: 'बकाया राशि लिमिट से अधिक होने पर नया उधार आर्डर ऑटो-ब्लॉक करें',
        },
        {
          key: 'retailerShowPackageCount',
          label: 'इनवॉइस में पैकिंग कार्टन / थैली / कट्टा नग दिखाएं',
          desc: 'बंद करने पर दुकानदार को बिल PDF व ट्रैकिंग में कुल नग/पैकेज संख्या नहीं दिखेगी',
        },
      ],
    },
    {
      roleTitle: 'फील्ड सेल्समैन अधिकार (Salesman)',
      subtitle: 'फील्ड बुकिंग, रेट दृश्यता, नया दुकानदार व वसूली',
      icon: Briefcase,
      accent: 'text-indigo-700',
      items: [
        {
          key: 'salesmanCanViewRates',
          label: 'सेल्समैन को थोक रेट दिखाएं (View Rates)',
          desc: 'बंद करने पर सेल्समैन केवल क्वांटिटी के साथ आर्डर ले सकेगा, रेट नहीं दिखेंगे',
        },
        {
          key: 'salesmanCanBookAboveCredit',
          label: 'लिमिट से ऊपर इमरजेंसी आर्डर बुकिंग',
          desc: 'सेल्समैन ओवरड्यू दुकान का भी इमरजेंसी आर्डर एडमिन अप्रूवल हेतु बुक कर सकेगा',
        },
        {
          key: 'salesmanCanGiveDiscount',
          label: 'अतिरिक्त ट्रेड छूट / स्कीम चुनने का अधिकार',
          desc: 'फील्ड में स्कीम के अलावा अतिरिक्त छूट विकल्प लागू करने की अनुमति',
        },
        {
          key: 'salesmanCanAddRetailer',
          label: 'फील्ड से नई दुकान जोड़ने का अधिकार',
          desc: 'सेल्समैन रास्ते में नई दुकान का पंजीकरण जोड़ सकेगा',
        },
        {
          key: 'salesmanCanCollectCash',
          label: 'नकद / PhonePe वसूली रसीद काटना',
          desc: 'सेल्समैन द्वारा मौके पर वसूली रसीद दर्ज करने की अनुमति',
        },
        {
          key: 'salesmanCanViewAllShops',
          label: 'सभी गांव/बीट की दुकानें देखने की अनुमति',
          desc: 'बंद रखने पर सेल्समैन को केवल उसी को असाइंड गांव व दुकानें दिखेंगी (Strict Privacy)',
        },
        {
          key: 'salesmanCanViewFinancialDetails',
          label: 'क्रेडिट लिमिट, ओवरड्यू और पिछला भुगतान विवरण दिखाएं',
          desc: 'बंद करने पर सेल्समैन को दुकानदार का वित्तीय खाता/बकाया गोपनीय रहेगा',
        },
      ],
    },
    {
      roleTitle: 'वेयरहाउस माल पैकर अधिकार (Packer)',
      subtitle: 'पैकिंग सत्यापन, नया आइटम जोड़ना, रिप्लेसमेंट व होल्ड नियंत्रण (बिना रेट)',
      icon: Package,
      accent: 'text-purple-700',
      items: [
        {
          key: 'packerCanMarkOutOfStock',
          label: 'स्टॉक न होने पर आइटम शून्य करने का अधिकार',
          desc: 'अनुपलब्ध आइटम को पैकर हटाकर केवल उपलब्ध माल को बिलर को भेज सकेगा',
        },
        {
          key: 'packerRequireNagCount',
          label: 'सबमिट पर कार्टन / थैली / कट्टा गिनती अनिवार्य',
          desc: 'कुल नग (Carton + Theli + Katta) दर्ज किए बिना पैकिंग पूरी नहीं होगी',
        },
        {
          key: 'packerCanAddItems',
          label: 'पैकिंग के दौरान नया प्रोडक्ट जोड़ने का अधिकार',
          desc: 'बंद करने पर पैकर ऑर्डर में नया आइटम नहीं जोड़ सकेगा',
        },
        {
          key: 'packerCanRemoveItemsDuringPacking',
          label: 'पैकिंग के दौरान ऑर्डर से आइटम हटाने (Remove) का अधिकार',
          desc: 'चालू करने पर पैकर स्टॉक न होने पर आइटम हटाकर पैक डिफरेंस ऑडिट लॉग दर्ज कर सकेगा',
        },
        {
          key: 'packerRequireApprovalForAdd',
          label: 'नया आइटम जोड़ने पर एडमिन/बिलर अप्रूवल अनिवार्य',
          desc: 'बंद करने पर पैकर बिना अप्रूवल सीधे अतिरिक्त आइटम जोड़ पाएगा',
        },
        {
          key: 'packerRequireApprovalForIncrease',
          label: 'मात्रा बढ़ाने पर एडमिन/बिलर अप्रूवल अनिवार्य',
          desc: 'ऑर्डर मात्रा से अधिक पैक करने से पहले आधिकारिक स्वीकृति जरूरी हो',
        },
        {
          key: 'packerRequireApprovalForReplacement',
          label: 'प्रोडक्ट रिप्लेसमेंट पर अप्रूवल अनिवार्य',
          desc: 'बदला गया उत्पाद ग्राहक सहमति व एडमिन/बिलर अनुमोदन के बाद ही जुड़े',
        },
        {
          key: 'packerCanHoldAndPartialDispatch',
          label: 'ऑर्डर होल्ड व आंशिक डिस्पैच (Partial Dispatch) की अनुमति',
          desc: 'पैकर कम स्टॉक पर आंशिक माल भेजकर -BO बैकऑर्डर या होल्ड कर सकेगा',
        },
      ],
    },
    {
      roleTitle: 'बिलर व ऑफिस एडमिन सहायक अधिकार (Biller)',
      subtitle: 'BUSY बिलिंग, पैकिंग बदलाव अप्रूवल, दुकानदार अप्रूवल व पासवर्ड नियंत्रण',
      icon: FileText,
      accent: 'text-amber-700',
      items: [
        {
          key: 'billerCanApprovePackingChanges',
          label: 'पैकिंग बदलाव / अतिरिक्त आइटम / रिप्लेसमेंट अप्रूवल अधिकार',
          desc: 'बंद करने पर केवल Admin ही पैकिंग बदलाव अनुरोधों को पास या खारिज कर सकेगा',
        },
        {
          key: 'billerCanApproveRetailers',
          label: 'नए दुकानदारों की आवेदन जांच व अप्रूवल',
          desc: 'बिलर पेंडिंग दुकानदारों को Under Review / More Info / Approve कर सकेगा',
        },
        {
          key: 'billerCanManagePasswords',
          label: 'दुकानदार लॉगिन ID व अस्थायी पासवर्ड रीसेट',
          desc: 'भूलने पर बिलर दुकानदार का अस्थायी पासवर्ड जनरेट कर सकेगा',
        },
        {
          key: 'billerCanViewLiveTracking',
          label: 'Live Tracking & Employee Activity डैशबोर्ड अधिकार',
          desc: 'बिलर Salesman व Delivery Boy की लाइव GPS लोकेशन व गतिविधि टाइमलाइन देख सकेगा',
        },
        {
          key: 'billerCanVerifyKyc',
          label: 'Shopkeeper KYC Verification & Approval अधिकार',
          desc: 'बिलर दुकानदारों के एन्क्रिप्टेड KYC दस्तावेज जांचकर स्वीकृत/अस्वीकृत कर सकेगा',
        },
        {
          key: 'billerCanVerifyEmployeeKyc',
          label: 'Employee KYC Verification & Compliance अधिकार',
          desc: 'बिलर Salesman/Packer/Delivery Boy के एन्क्रिप्टेड KYC दस्तावेज सत्यापित कर सकेगा',
        },
        {
          key: 'billerCanViewPaymentControlCentre',
          label: 'Payment & Collection Control Centre (15 KPI & Reports)',
          desc: 'बिलर भुगतान नियंत्रण केंद्र, 24h SLA कतार व 10 एक्सपोर्ट रिपोर्ट्स देख सकेगा',
        },
        {
          key: 'billerCanResetShopkeeperPasswords',
          label: 'दुकानदार पासवर्ड रीसेट लिंक व खाता नियंत्रण (Account Logins)',
          desc: 'बिलर दुकानदार को Reset Link/Temp Password व Welcome Email पुनः भेज सकेगा',
        },
        {
          key: 'billerCanChangeProductAvailability',
          label: 'उत्पाद उपलब्धता बदलें (Unavailable / Hide)',
          desc: 'बिना आइटम डिलीट किए उत्पाद को अस्थायी बंद या छुपाने की अनुमति',
        },
        {
          key: 'billerCanEditRates',
          label: 'बिलिंग से पहले रेट / मूल्य बदलने का अधिकार',
          desc: 'केवल अनुमति मिलने पर बिलर बिल मूल्य संशोधित कर पाएगा',
        },
        {
          key: 'billerCanCancelOrder',
          label: 'आर्डर रद्द (Cancel) करने का अधिकार',
          desc: 'बंद रखने पर केवल एडमिन ही कोई आर्डर रद्द या डिलीट कर सकता है',
        },
        {
          key: 'billerCanBypassPacking',
          label: 'बिना पैकिंग के सीधे बिल कन्वर्ट (Bypass)',
          desc: 'आपात स्थिति में पैकिंग स्टेज छोड़कर सीधे BUSY बिल बनाने की अनुमति',
        },
        {
          key: 'billerCanCreatePhoneOrder',
          label: 'फोन ऑर्डर दर्ज करने का अधिकार (Phone Order Entry)',
          desc: 'दुकानदार के फोन कॉल पर बिलर सीधे पोर्टल में सेल ऑर्डर बना सकेगा',
        },
        {
          key: 'billerCanEditBills',
          label: 'BUSY बिल सुधार (Bill Correction) करने का अधिकार',
          desc: 'बिल बनने के बाद इनवॉइस नं/राशि/भुगतान शर्तें संशोधित करने की अनुमति',
        },
        {
          key: 'billerRequireAdminApprovalForBillEdit',
          label: 'बिल सुधार (Bill Edit) पर Admin अप्रूवल अनिवार्य',
          desc: 'चालू रखने पर बिलर का बिल संशोधन Admin स्वीकृति के बाद ही लागू होगा',
        },
        {
          key: 'billerCanApprovePayments',
          label: 'भुगतान रसीद सत्यापित (Verify Payment) करने का अधिकार',
          desc: 'बिलर फील्ड सेल्समैन/दुकानदार की पेमेंट रसीद सत्यापित कर सकेगा',
        },
        {
          key: 'billerCanCorrectPayments',
          label: 'पेमेंट राशि / माध्यम सुधार (Payment Correction)',
          desc: 'गलत दर्ज पेमेंट राशि या UPI/Cash मोड को कारण सहित सुधारने की अनुमति',
        },
        {
          key: 'billerRequireAdminApprovalForLargePayment',
          label: 'सीमा से बड़े पेमेंट पर Admin अप्रूवल अनिवार्य',
          desc: 'नीचे तय सीमा (Threshold) से अधिक राशि के पेमेंट/संशोधन पर Admin स्वीकृति जरूरी हो',
        },
        {
          key: 'billerCanTempLockOrders',
          label: 'अस्थायी ऑर्डर लॉक (Temp Order Lock) लगाने/हटाने का अधिकार',
          desc: 'ओवरड्यू होने पर बिलर नए ऑर्डर रोक सकेगा (लॉगिन व पुराने बिल चालू रहेंगे)',
        },
        {
          key: 'billerCanFullLockAccounts',
          label: 'पूर्ण खाता लॉगिन लॉक (Full Account Lock)',
          desc: 'गंभीर डिफॉल्ट पर दुकानदार का पूरा पोर्टल लॉगिन ब्लॉक करने का उच्च अधिकार',
        },
        {
          key: 'billerCanSendNotices',
          label: 'दुकानदारों को नोटिस / पेमेंट रिमाइंडर भेजना',
          desc: 'डैशबोर्ड पर दिखने वाले व्यक्तिगत या समूह नोटिस भेजने व हटाने की अनुमति',
        },
        {
          key: 'billerCanAssignDelivery',
          label: 'डिलीवरी बॉय व अपेक्षित डिलीवरी तिथि शेड्यूल / री-शेड्यूल',
          desc: 'बिलिंग व बाद में डिलीवरी एजेंट बदलने व कारण सहित तिथि बदलने की अनुमति',
        },
        {
          key: 'billerCanManageProducts',
          label: 'नया उत्पाद जोड़ना व रेट/स्टॉक/GST संपादन अधिकार',
          desc: 'बिलर नए उत्पाद जोड़ सकेगा तथा उत्पाद मास्टर अपडेट कर पाएगा',
        },
        {
          key: 'billerRequireAdminApprovalForPriceChange',
          label: 'उत्पाद रेट/स्टॉक/GST बदलाव पर Admin अप्रूवल अनिवार्य',
          desc: 'चालू रहने पर बिलर का रेट या स्टॉक बदलाव Admin स्वीकृति कतार में जाएगा',
        },
        {
          key: 'billerCanManageComplaints',
          label: 'शिकायतें जांचना व ग्राहक को जवाब देना (Complaints)',
          desc: 'बिलर ग्राहक शिकायतों पर कार्रवाई कर स्थिति अपडेट कर सकेगा',
        },
        {
          key: 'billerCanViewSalesmanMonitor',
          label: 'सेल्समैन विज़िट व फॉलो-अप कॉल मॉनिटरिंग',
          desc: 'बिलर पेंडिंग फॉलो-अप पर कॉल अपडेट (Salesman इतिहास सुरक्षित रखते हुए) जोड़ सकेगा',
        },
        {
          key: 'billerCanViewPackerMonitor',
          label: 'वेयरहाउस पैकर मॉनिटर व पैकिंग समय ट्रैकिंग',
          desc: 'पैकर द्वारा चल रही पैकिंग, समय व सुधार अनुरोध लाइव देखने की अनुमति',
        },
        {
          key: 'billerCanViewDeliveryMonitor',
          label: 'डिलीवरी बॉय डिस्पैच व पेंडिंग डिलीवरी मॉनिटर',
          desc: 'सभी डिलीवरी एजेंट्स के असाइन और असफल आर्डर्स की निगरानी का अधिकार',
        },
        {
          key: 'billerCanManageNotifications',
          label: 'स्मार्ट पॉपअप व स्कीम नोटिफिकेशन प्रबंधन (Smart Notifications)',
          desc: 'बिलर दुकानदारों के लिए स्कीम पॉपअप, डैशबोर्ड बैनर और टारगेटेड नोटिस बना/भेज सकेगा',
        },
        {
          key: 'billerCanManageTerms',
          label: 'नियम व शर्तें संस्करण प्रबंधन (Terms & Conditions)',
          desc: 'बिलर नियम एवं शर्तों का ड्राफ्ट व स्वीकृति रिपोर्ट देख/प्रबंधित कर सकेगा',
        },
        {
          key: 'billerCanManageContacts',
          label: 'कंपनी संपर्क व डिस्प्ले सेटिंग्स प्रबंधन (Contact Desk)',
          desc: 'बिलर सपोर्ट हेल्पलाइन, व्हाट्सएप नंबर व कंपनी डिस्प्ले क्रम अपडेट कर सकेगा',
        },
      ],
    },
    {
      roleTitle: 'डिलीवरी बॉय अधिकार (Delivery Boy)',
      subtitle: 'डोरस्टेप पेमेंट, रिटर्न व डिलीवरी प्रूफ',
      icon: Truck,
      accent: 'text-emerald-700',
      items: [
        {
          key: 'deliveryCanCollectPayment',
          label: 'डिलीवरी पर कैश / UPI / चेक वसूली',
          desc: 'डिलीवरी के समय ग्राहक से बकाया या बिल राशि जमा करने का अधिकार',
        },
        {
          key: 'deliveryCanLogReturn',
          label: 'मौके पर डैमेज / एक्सपायरी वापसी दर्ज करना',
          desc: 'फटे पाउच या एक्सपायरी माल की वापसी रिक्वेस्ट एडमिन को भेजने की अनुमति',
        },
        {
          key: 'deliveryRequirePhotoProof',
          label: 'डिलीवरी पूर्ण करने पर फोटो / हस्ताक्षर अनिवार्य',
          desc: 'बिना फोटो प्रूफ अपलोड किए डिलीवरी कन्फर्म बंद करें',
        },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
            <Lock className="w-5 h-5 text-indigo-600" />
            <span>5-रोल्स अधिकार व परमिशन कंट्रोल (Role Rights Matrix)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            एडमिन तय कर सकता है कि सेल्समैन को रेट दिखेंगे या नहीं, और बिलर को पासवर्ड/अप्रूवल/उपलब्धता अधिकार मिलेंगे या नहीं
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={() => applyPreset('STRICT')}
            className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 transition cursor-pointer"
          >
            कड़ा नियंत्रण मोड (Strict)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('FLEXIBLE')}
            className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition cursor-pointer"
          >
            तेज़ फील्ड मोड (Open)
          </button>
          <button
            type="button"
            onClick={() => applyPreset('DEFAULT')}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 flex items-center gap-1 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>डिफ़ॉल्ट रीसेट</span>
          </button>
        </div>
      </div>

      {savedBanner && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{savedBanner}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {groups.map(group => {
          const Icon = group.icon;
          const activeCount = group.items.filter(it => perms[it.key]).length;
          return (
            <div
              key={group.roleTitle}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5"
            >
              <div className="flex items-start justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-slate-100">
                    <Icon className={`w-4 h-4 ${group.accent}`} />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm">{group.roleTitle}</h4>
                    <p className="text-[11px] text-slate-500">{group.subtitle}</p>
                  </div>
                </div>
                <span className="font-mono text-xs font-bold text-slate-500 tabular-nums">
                  {activeCount}/{group.items.length} सक्रिय
                </span>
              </div>

              <div className="divide-y divide-slate-100">
                {group.items.map(item => {
                  const enabled = Boolean(perms[item.key]);
                  return (
                    <div
                      key={item.key}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800">{item.label}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() => handleToggle(item.key, item.label)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                          enabled ? 'bg-emerald-600' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                            enabled ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Productive Visit Rule & Biller Payment Threshold Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-slate-900 text-sm">
              प्रोडक्टिव विज़िट नियम (Productive Visit Rule — Admin Defined)
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              तय करें कि किस आधार पर सेल्समैन की विज़िट को Productive माना जाए
            </p>
          </div>
          <select
            value={perms.productiveVisitRule || 'ORDER_OR_PAYMENT'}
            onChange={async (e) => {
              const val = e.target.value as 'ORDER_ONLY' | 'ORDER_OR_PAYMENT' | 'ORDER_AND_PAYMENT';
              await updateRolePermissions({ productiveVisitRule: val });
              setSavedBanner('Productive Visit नियम अपडेट कर दिया गया');
              setTimeout(() => setSavedBanner(null), 2500);
            }}
            className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800 bg-slate-50"
          >
            <option value="ORDER_OR_PAYMENT">ऑर्डर या पेमेंट वसूली (Order OR Payment)</option>
            <option value="ORDER_ONLY">केवल सेल ऑर्डर प्राप्त होने पर (Order Only)</option>
            <option value="ORDER_AND_PAYMENT">ऑर्डर और पेमेंट दोनों (Order AND Payment)</option>
          </select>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-slate-900 text-sm">
              बिलर पेमेंट अप्रूवल सीमा (Biller Payment Threshold ₹)
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              इस राशि से अधिक पेमेंट सत्यापन या संशोधन पर Admin अप्रूवल लागू होगा
            </p>
          </div>
          <input
            type="number"
            min={0}
            step={500}
            value={perms.billerPaymentApprovalThreshold ?? 10000}
            onChange={async (e) => {
              const val = Math.max(0, Number(e.target.value) || 0);
              await updateRolePermissions({ billerPaymentApprovalThreshold: val });
              setSavedBanner(`पेमेंट थ्रेशोल्ड ₹${val.toLocaleString('en-IN')} अपडेट किया गया`);
              setTimeout(() => setSavedBanner(null), 2500);
            }}
            className="w-36 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-900 bg-slate-50"
          />
        </div>
      </div>
    </div>
  );
};
