import React, { useState } from 'react';
import {
  ShieldAlert,
  Megaphone,
  Percent,
  PackagePlus,
  CreditCard,
  Zap,
  Download,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  CheckCircle2,
  Send,
  IndianRupee,
  Lock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { OrderStatus, PaymentMode } from '../../types';
import { generateFeaturesPdf } from '../../utils/generateFeaturesPdf';

export const AdminRightsTab: React.FC = () => {
  const {
    retailers,
    products,
    orders,
    payments,
    auditLogs,
    currentUser,
    adminBulkAdjustPrices,
    adminRefillLowStock,
    adminBulkAdjustCreditLimits,
    adminFreezeOverdueRetailers,
    adminBulkAdvanceOrders,
    adminBroadcastNotice,
    recordPayment,
    resetDemoData,
  } = useApp();

  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // 1. Broadcast Notice State
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [broadcastAudience, setBroadcastAudience] = useState('सभी स्टाफ व दुकानदार');

  // 2. Bulk Price Adjustment State
  const [priceCategory, setPriceCategory] = useState('ALL');
  const [pricePercent, setPricePercent] = useState<number>(2);

  // 3. Direct Admin Receipt State
  const [receiptRetailerId, setReceiptRetailerId] = useState(retailers[0]?.id || '');
  const [receiptAmount, setReceiptAmount] = useState<number>(5000);
  const [receiptMode, setReceiptMode] = useState<PaymentMode>('UPI');
  const [receiptRef, setReceiptRef] = useState('');

  // 4. Bulk Pipeline Advance State
  const [fromStatus, setFromStatus] = useState<OrderStatus>('PENDING_PACKING');
  const [toStatus, setToStatus] = useState<OrderStatus>('PACKED');

  // Confirm Reset
  const [confirmReset, setConfirmReset] = useState(false);

  const notify = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(null), 4000);
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle.trim() || !broadcastMsg.trim()) return;
    await adminBroadcastNotice(broadcastTitle.trim(), broadcastMsg.trim(), broadcastAudience);
    setBroadcastTitle('');
    setBroadcastMsg('');
    notify(`ब्रॉडकास्ट नोटिस [${broadcastAudience}] को सफलतापूर्वक भेजा गया!`);
  };

  const handleBulkPrice = async () => {
    const count = await adminBulkAdjustPrices(pricePercent, priceCategory);
    notify(`${count} उत्पादों के थोक रेट ${pricePercent > 0 ? '+' : ''}${pricePercent}% अपडेट हो गए!`);
  };

  const handleRefillStock = async () => {
    const count = await adminRefillLowStock(50, 100);
    notify(
      count > 0
        ? `50 पेटी से कम स्टॉक वाले ${count} उत्पादों में +100 पेटी जोड़ी गई!`
        : 'सभी उत्पादों में पहले से पर्याप्त स्टॉक (50+ पेटी) उपलब्ध है।'
    );
  };

  const handleDirectReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    const ret = retailers.find(r => r.id === receiptRetailerId);
    if (!ret || receiptAmount <= 0) return;
    await recordPayment({
      retailerId: ret.id,
      retailerName: ret.shopName,
      village: ret.village,
      amount: receiptAmount,
      mode: receiptMode,
      collectedByRole: 'ADMIN',
      collectorId: currentUser.id,
      collectorName: currentUser.name,
      upiTxnId: receiptMode === 'UPI' || receiptMode === 'PHONEPE_QR' ? receiptRef || undefined : undefined,
      chequeNumber: receiptMode === 'CHEQUE' ? receiptRef || undefined : undefined,
      notes: 'एडमिन द्वारा डायरेक्ट ऑफिस रसीद दर्ज',
    });
    setReceiptRef('');
    notify(`${ret.shopName} की ₹${receiptAmount.toLocaleString('en-IN')} रसीद सीधे जमा की गई!`);
  };

  const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csvContent = [
      headers.join(','),
      ...rows.map(row =>
        row
          .map(cell => {
            const s = String(cell ?? '').replace(/"/g, '""');
            return `"${s}"`;
          })
          .join(',')
      ),
    ].join('\n');
    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    notify(`${filename} सफलतापूर्वक डाउनलोड हो गई!`);
  };

  const downloadJsonBackup = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      exportedBy: currentUser.name,
      retailersCount: retailers.length,
      productsCount: products.length,
      ordersCount: orders.length,
      paymentsCount: payments.length,
      retailers,
      products,
      orders,
      payments,
      auditLogs,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vyapar_distro_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('संपूर्ण कंपनी डेटा बैकअप (.json) डाउनलोड हो गया!');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-black text-slate-900 text-base flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-600" />
            <span>एडमिन विशेष अधिकार व सुपर कमांड (Super Admin Rights Console)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            बल्क प्राइस संशोधन, गोदाम रीफिल, क्रेडिट फ्रीज, डायरेक्ट ऑफिस रसीद, ब्रॉडकास्ट नोटिस और डेटा बैकअप अधिकार
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-slate-600 tabular-nums">
          <span>{products.length} उत्पाद</span>
          <span aria-hidden="true">·</span>
          <span>{retailers.length} दुकानें</span>
          <span aria-hidden="true">·</span>
          <span>{orders.length} ऑर्डर्स</span>
        </div>
      </div>

      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. BROADCAST ANNOUNCEMENT */}
        <form
          onSubmit={handleBroadcast}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5 text-xs"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Megaphone className="w-4 h-4 text-indigo-600" />
            <div>
              <h4 className="font-bold text-slate-900 text-sm">1. कंपनी-व्यापी नोटिस व अलर्ट भेजें</h4>
              <p className="text-[11px] text-slate-500">
                सभी स्टाफ व दुकानदारों के नोटिफिकेशन व WhatsApp प्रीव्यू में तुरंत भेजें
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">लक्ष्य समूह (Target Audience)</label>
              <select
                value={broadcastAudience}
                onChange={e => setBroadcastAudience(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="सभी स्टाफ व दुकानदार">सभी स्टाफ व दुकानदार</option>
                <option value="केवल फील्ड सेल्समैन">केवल फील्ड सेल्समैन</option>
                <option value="केवल पैकर व बिलर टीम">केवल पैकर व बिलर टीम</option>
                <option value="केवल डिलीवरी टीम">केवल डिलीवरी टीम</option>
                <option value="सभी पंजीकृत दुकानदार">सभी पंजीकृत दुकानदार</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">सूचना शीर्षक *</label>
              <input
                type="text"
                required
                placeholder="उदा. आज का विशेष रेट ऑफर"
                value={broadcastTitle}
                onChange={e => setBroadcastTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">संदेश विवरण *</label>
            <textarea
              rows={2}
              required
              placeholder="सभी सेल्समैन व दुकानदारों के लिए ज़रूरी सूचना लिखें..."
              value={broadcastMsg}
              onChange={e => setBroadcastMsg(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>लाइव ब्रॉडकास्ट भेजें</span>
          </button>
        </form>

        {/* 2. DIRECT ADMIN RECEIPT ENTRY */}
        <form
          onSubmit={handleDirectReceipt}
          className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3.5 text-xs"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <IndianRupee className="w-4 h-4 text-emerald-600" />
            <div>
              <h4 className="font-bold text-slate-900 text-sm">2. एडमिन डायरेक्ट ऑफिस रसीद (Cash / Bank / NEFT)</h4>
              <p className="text-[11px] text-slate-500">
                सीधे मालिक/ऑफिस में आए भुगतान की रसीद काटें और उधारी तुरंत घटाएं
              </p>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">दुकानदार चुनें</label>
            <select
              value={receiptRetailerId}
              onChange={e => setReceiptRetailerId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
            >
              {retailers.map(r => (
                <option key={r.id} value={r.id}>
                  {r.shopName} ({r.village}) - बकाया: ₹{r.currentDue.toLocaleString('en-IN')}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block font-bold text-slate-700 mb-1">राशि (₹) *</label>
              <input
                type="number"
                min={1}
                required
                value={receiptAmount}
                onChange={e => setReceiptAmount(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">माध्यम</label>
              <select
                value={receiptMode}
                onChange={e => setReceiptMode(e.target.value as PaymentMode)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="UPI">UPI / NEFT</option>
                <option value="CASH">नकद (Cash)</option>
                <option value="PHONEPE_QR">PhonePe QR</option>
                <option value="CHEQUE">चेक (Cheque)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">रेफ. / चेक सं.</label>
              <input
                type="text"
                placeholder="उदा. UTR1234"
                value={receiptRef}
                onChange={e => setReceiptRef(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>रसीद काटें व उधारी घटाएं</span>
          </button>
        </form>

        {/* 3. BULK PRICE & INVENTORY RIGHTS */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Percent className="w-4 h-4 text-amber-600" />
            <div>
              <h4 className="font-bold text-slate-900 text-sm">3. बल्क रेट बदलाव व गोदाम स्टॉक रीफिल अधिकार</h4>
              <p className="text-[11px] text-slate-500">
                पूरे कैटलॉग या किसी श्रेणी के थोक भाव एक साथ बढ़ाएं/घटाएं
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">उत्पाद श्रेणी चुनें</label>
              <select
                value={priceCategory}
                onChange={e => setPriceCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-semibold"
              >
                <option value="ALL">सभी उत्पाद (All Categories)</option>
                <option value="EDIBLE_OIL">खाद्य तेल (Edible Oil)</option>
                <option value="GHEE">शुद्ध घी व डेयरी (Ghee)</option>
                <option value="SPICES">मसाले (Spices)</option>
                <option value="BEVERAGES">पेय व चाय (Beverages)</option>
                <option value="CONFECTIONERY">बिस्कुट व स्नैक्स</option>
                <option value="GRAINS">आटा व अनाज (Grains)</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">बदलाव प्रतिशत (%)</label>
              <input
                type="number"
                value={pricePercent}
                onChange={e => setPricePercent(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleBulkPrice}
              className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold transition cursor-pointer"
            >
              थोक रेट लागू करें ({pricePercent > 0 ? '+' : ''}
              {pricePercent}%)
            </button>
            <button
              type="button"
              onClick={handleRefillStock}
              className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <PackagePlus className="w-4 h-4 text-emerald-400" />
              <span>कम स्टॉक रीफिल (+100 पेटी)</span>
            </button>
          </div>
        </div>

        {/* 4. GLOBAL CREDIT & ORDER OVERRIDE RIGHTS */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <CreditCard className="w-4 h-4 text-rose-600" />
            <div>
              <h4 className="font-bold text-slate-900 text-sm">4. क्रेडिट पॉलिसी व आर्डर पाइपलाइन ओवरराइड</h4>
              <p className="text-[11px] text-slate-500">
                क्रेडिट सीमा विस्तार, ओवरड्यू ऑटो-ब्लॉक व आपातकालीन आर्डर मूवमेंट
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={async () => {
                const n = await adminBulkAdjustCreditLimits(10000);
                notify(`${n} सक्रिय दुकानदारों की क्रेडिट लिमिट +₹10,000 बढ़ाई गई!`);
              }}
              className="py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold transition cursor-pointer"
            >
              +₹10,000 क्रेडिट सीमा बढ़ाएं (सभी)
            </button>
            <button
              type="button"
              onClick={async () => {
                const n = await adminFreezeOverdueRetailers();
                notify(
                  n > 0
                    ? `लिमिट पार कर चुके ${n} ओवरड्यू दुकानदारों को ऑटो-ब्लॉक किया गया!`
                    : 'कोई भी सक्रिय दुकानदार क्रेडिट लिमिट से बाहर नहीं है।'
                );
              }}
              className="py-2.5 px-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>ओवरड्यू खाते ब्लॉक करें</span>
            </button>
          </div>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <p className="font-bold text-slate-700 flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-indigo-600" />
              <span>आपातकालीन आर्डर बल्क मूवमेंट (Force Advance):</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={fromStatus}
                onChange={e => setFromStatus(e.target.value as OrderStatus)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                <option value="PENDING_PACKING">PENDING_PACKING (पैकिंग बाकी)</option>
                <option value="PACKED">PACKED (पैक हो चुका)</option>
                <option value="PENDING_BILLING">PENDING_BILLING (बिलिंग बाकी)</option>
                <option value="BILLED_DISPATCHED">BILLED_DISPATCHED (डिस्पैच)</option>
              </select>
              <span className="font-bold text-slate-400">→</span>
              <select
                value={toStatus}
                onChange={e => setToStatus(e.target.value as OrderStatus)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                <option value="PACKED">PACKED (पैक पूर्ण)</option>
                <option value="PENDING_BILLING">PENDING_BILLING (बिलिंग के लिए)</option>
                <option value="BILLED_DISPATCHED">BILLED_DISPATCHED (डिस्पैच)</option>
                <option value="DELIVERED">DELIVERED (डिलीवर)</option>
              </select>
              <button
                type="button"
                onClick={async () => {
                  const n = await adminBulkAdvanceOrders(fromStatus, toStatus);
                  notify(
                    n > 0
                      ? `${n} ऑर्डर्स सीधे ${fromStatus} से ${toStatus} में भेजे गए!`
                      : `${fromStatus} स्थिति में कोई आर्डर नहीं मिला।`
                  );
                }}
                className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-bold cursor-pointer"
              >
                फोर्स मूव करें
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5. DATA EXPORT, BACKUP & RESET RIGHTS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Download className="w-4 h-4 text-indigo-600" />
              <span>डेटा एक्सपोर्ट, खाता-बही CSV व सिस्टम बैकअप अधिकार</span>
            </h4>
            <p className="text-[11px] text-slate-500">
              Excel/CSV रिपोर्ट्स, पूर्ण JSON बैकअप व सिस्टम डॉक्यूमेंटेशन PDF एक क्लिक में डाउनलोड करें
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'retailers_ledger.csv',
                ['ID', 'Shop Name', 'Owner', 'Phone', 'Village', 'Category', 'Credit Limit', 'Current Due', 'Status'],
                retailers.map(r => [
                  r.id,
                  r.shopName,
                  r.ownerName,
                  r.phone,
                  r.village,
                  r.category,
                  r.creditLimit,
                  r.currentDue,
                  r.status,
                ])
              )
            }
            className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-bold text-slate-800 flex flex-col items-center gap-1.5 text-center transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>दुकानदार CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'orders_report.csv',
                ['Order Number', 'Retailer', 'Village', 'Booked By', 'Status', 'Total Amount', 'BUSY Invoice', 'Created At'],
                orders.map(o => [
                  o.orderNumber,
                  o.retailerName,
                  o.village,
                  o.salesmanName,
                  o.status,
                  o.totalAmount,
                  o.busyInvoiceNumber || '',
                  o.createdAt,
                ])
              )
            }
            className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-bold text-slate-800 flex flex-col items-center gap-1.5 text-center transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
            <span>ऑर्डर्स CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'payments_register.csv',
                ['Receipt No', 'Retailer', 'Mode', 'Amount', 'Collector', 'Status', 'Timestamp'],
                payments.map(p => [
                  p.receiptNumber,
                  p.retailerName,
                  p.mode,
                  p.amount,
                  p.collectorName,
                  p.status,
                  p.timestamp,
                ])
              )
            }
            className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-bold text-slate-800 flex flex-col items-center gap-1.5 text-center transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-teal-600" />
            <span>भुगतान CSV</span>
          </button>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'products_stock.csv',
                ['ID', 'Name', 'Brand', 'Category', 'Rate', 'MRP', 'Case Pack', 'Stock Cases'],
                products.map(p => [
                  p.id,
                  p.name,
                  p.company || '',
                  p.category,
                  p.ratePerUnit ?? 0,
                  p.mrp ?? 0,
                  p.casePack,
                  p.stockCases ?? 0,
                ])
              )
            }
            className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 font-bold text-slate-800 flex flex-col items-center gap-1.5 text-center transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-600" />
            <span>स्टॉक CSV</span>
          </button>

          <button
            type="button"
            onClick={downloadJsonBackup}
            className="p-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 font-bold text-indigo-800 flex flex-col items-center gap-1.5 text-center transition cursor-pointer"
          >
            <Download className="w-4 h-4 text-indigo-600" />
            <span>पूर्ण JSON बैकअप</span>
          </button>

          <button
            type="button"
            onClick={() => generateFeaturesPdf()}
            className="p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 font-bold text-emerald-900 flex flex-col items-center gap-1.5 text-center transition cursor-pointer"
          >
            <FileText className="w-4 h-4 text-emerald-600" />
            <span>फीचर्स PDF</span>
          </button>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[11px] text-slate-500">
            सिस्टम रीसेट अधिकार: सभी डेटा, सेटिंग्स व ऑर्डर्स को फैक्टरी डिफ़ॉल्ट डेमो अवस्था में वापस लाएं।
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>डेमो डेटा रीसेट करें</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await resetDemoData();
                  setConfirmReset(false);
                  notify('संपूर्ण सिस्टम फैक्टरी डिफ़ॉल्ट डेटा पर रीसेट हो गया!');
                }}
                className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer"
              >
                हाँ, पूरा रीसेट करें
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-700 font-bold cursor-pointer"
              >
                रद्द
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
