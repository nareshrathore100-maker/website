import React, { useState } from 'react';
import {
  IndianRupee,
  AlertTriangle,
  Clock,
  Phone,
  MessageCircle,
  Search,
  Filter,
  CheckCircle2,
  X,
  Edit,
  Save,
  ArrowUpRight,
  TrendingDown,
  Building2,
  Calendar,
  Share2,
  FileText,
  Download,
  ShieldCheck,
  Bell,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { OverdueTierKey, PaymentReminderRecord, Retailer } from '../../types';

export const AdminOutstandingAgingTab: React.FC = () => {
  const {
    retailers,
    beats,
    companySettings,
    adjustRetailerDue,
    creditAgreements,
    paymentReminders,
    createCreditAgreement,
    createPaymentReminder,
    resolvePaymentReminder,
    fetchRetailerCreditFile,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAgingFilter, setSelectedAgingFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH' | 'DUE' | 'CURRENT'>('ALL');
  const [selectedBeatFilter, setSelectedBeatFilter] = useState<string>('ALL');

  // Adjustment Modal State
  const [adjustTarget, setAdjustTarget] = useState<Retailer | null>(null);
  const [newDueAmount, setNewDueAmount] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>('');
  const [adjustSuccessMsg, setAdjustSuccessMsg] = useState(false);

  // WhatsApp Share Modal State
  const [whatsappModalTarget, setWhatsappModalTarget] = useState<Retailer | null>(null);
  const [copiedReminder, setCopiedReminder] = useState(false);

  // Written Credit Agreement Modal State
  const [agreementModalRetailer, setAgreementModalRetailer] = useState<Retailer | null>(null);
  const [agreementForm, setAgreementForm] = useState({
    creditLimit: 50000,
    creditPeriodDays: 15,
    paymentDueTerms: 'Payment due within 15 days from BUSY Tax Invoice date.',
    latePaymentTerms: 'Overdue accounts above 15 days may attract temporary credit dispatch hold.',
    disputeResolutionProcess: 'Any shortage/dispute must be logged at delivery or within 48 hours; official ledger settles in BUSY.',
    authorizedSignatory: 'Monika Industries Management',
    digitalAcknowledged: false,
    renewalNote: '',
  });
  const [creditBusy, setCreditBusy] = useState(false);
  const [creditMsg, setCreditMsg] = useState<string | null>(null);

  // Payment Reminder / Promise / Dispute Modal State
  const [reminderModalRetailer, setReminderModalRetailer] = useState<Retailer | null>(null);
  const [reminderForm, setReminderForm] = useState<{
    channel: PaymentReminderRecord['channel'];
    notes: string;
    invoiceNumber: string;
    promiseDate: string;
    promiseAmount: string;
    disputeReason: string;
    nextFollowUpDate: string;
  }>({
    channel: 'CALL_FOLLOWUP',
    notes: '',
    invoiceNumber: '',
    promiseDate: '',
    promiseAmount: '',
    disputeReason: '',
    nextFollowUpDate: '',
  });
  const [selectedTierFilter, setSelectedTierFilter] = useState<'ALL' | OverdueTierKey>('ALL');

  // Shopkeeper Credit File Export Modal State
  const [creditFileData, setCreditFileData] = useState<Record<string, unknown> | null>(null);
  const [creditFileLoading, setCreditFileLoading] = useState(false);

  // Helper to determine simulated aging days based on current due & retailer ID
  const getRetailerAgingDays = (r: Retailer) => {
    if (r.currentDue <= 0) return 0;
    // Deterministic simulation for demo
    if (r.id === 'ret-1') return 34; // Critical >30 days
    if (r.id === 'ret-2') return 18; // High 16-30 days
    if (r.id === 'ret-3') return 10; // Due 8-15 days
    if (r.id === 'ret-4') return 22; // High
    if (r.id === 'ret-5') return 4;  // Current 0-7 days
    return Math.min(45, Math.floor((r.currentDue / 2000) * 3) || 5);
  };

  const getAgingCategory = (days: number) => {
    if (days <= 0) return 'PAID';
    if (days <= 7) return 'CURRENT';
    if (days <= 15) return 'DUE';
    if (days <= 30) return 'HIGH';
    return 'CRITICAL';
  };

  const getOverdueTier = (r: Retailer): OverdueTierKey => {
    const days = getRetailerAgingDays(r);
    const allowed = r.allowedCreditDays || 15;
    if (days === 0 || days < allowed - 2) return 'DUE_SOON';
    if (days <= allowed) return 'DUE_TODAY';
    const overdue = days - allowed;
    if (overdue <= 7) return 'OVERDUE_1_7';
    if (overdue <= 15) return 'OVERDUE_8_15';
    if (overdue <= 30) return 'OVERDUE_16_30';
    return 'OVERDUE_30_PLUS';
  };

  // Calculations
  const retailersWithDue = retailers.filter(r => r.currentDue > 0);
  const totalMarketOutstanding = retailers.reduce((sum, r) => sum + (r.currentDue || 0), 0);

  const bucketCurrent = retailers
    .filter(r => getAgingCategory(getRetailerAgingDays(r)) === 'CURRENT')
    .reduce((sum, r) => sum + r.currentDue, 0);

  const bucketDue = retailers
    .filter(r => getAgingCategory(getRetailerAgingDays(r)) === 'DUE')
    .reduce((sum, r) => sum + r.currentDue, 0);

  const bucketHigh = retailers
    .filter(r => getAgingCategory(getRetailerAgingDays(r)) === 'HIGH')
    .reduce((sum, r) => sum + r.currentDue, 0);

  const bucketCritical = retailers
    .filter(r => getAgingCategory(getRetailerAgingDays(r)) === 'CRITICAL')
    .reduce((sum, r) => sum + r.currentDue, 0);

  // Filter retailers
  const filteredRetailers = retailers.filter(r => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      r.shopName.toLowerCase().includes(q) ||
      r.ownerName.toLowerCase().includes(q) ||
      r.phone.includes(q) ||
      r.village.toLowerCase().includes(q);

    const matchBeat = selectedBeatFilter === 'ALL' || r.beatId === selectedBeatFilter;

    const days = getRetailerAgingDays(r);
    const cat = getAgingCategory(days);
    const matchAging =
      selectedAgingFilter === 'ALL' ||
      (selectedAgingFilter === 'CRITICAL' && cat === 'CRITICAL') ||
      (selectedAgingFilter === 'HIGH' && cat === 'HIGH') ||
      (selectedAgingFilter === 'DUE' && cat === 'DUE') ||
      (selectedAgingFilter === 'CURRENT' && cat === 'CURRENT');

    const tier = getOverdueTier(r);
    const matchTier = selectedTierFilter === 'ALL' || tier === selectedTierFilter;

    return matchSearch && matchBeat && matchAging && matchTier;
  });

  // Open Adjust Modal
  const openAdjustModal = (r: Retailer) => {
    setAdjustTarget(r);
    setNewDueAmount(r.currentDue);
    setAdjustReason('');
    setAdjustSuccessMsg(false);
  };

  const handleSaveAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;

    adjustRetailerDue(adjustTarget.id, newDueAmount, adjustReason);
    setAdjustSuccessMsg(true);
    setTimeout(() => {
      setAdjustTarget(null);
      setAdjustSuccessMsg(false);
    }, 1200);
  };

  // WhatsApp Reminder Text Generator
  const generateWhatsAppReminderText = (r: Retailer) => {
    const days = getRetailerAgingDays(r);
    return `नमस्ते ${r.ownerName} जी! (${r.shopName})\n\n${companySettings.companyName} की ओर से सादर प्रणाम।\n\nआपकी दुकान का कुल बकाया उधारी खाता:\n💰 बकाया राशि: ₹${r.currentDue.toLocaleString('en-IN')}\n⏱️ बकाया अवधि: लगभग ${days} दिन से\n\nकृपया सुविधा अनुसार निम्नलिखित बैंक या UPI पर भुगतान करने का कष्ट करें:\n🏦 बैंक: ${companySettings.bankName || 'SBI'}\nखाता संख्या: ${companySettings.bankAccountNumber || '3892010049281'}\nIFSC: ${companySettings.bankIfsc || 'SBIN0001248'}\n📱 PhonePe/GPay UPI: ${companySettings.upiId || 'monikaindustries@sbi'}\n\nभुगतान के पश्चात स्क्रीनशॉट इसी नंबर पर साझा करें। सहयोग हेतु धन्यवाद!\n- ${companySettings.ownerName} (+91 ${companySettings.adminPhone})`;
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / Credit Aging Overview */}
      <div className="bg-gradient-to-r from-slate-900 via-rose-950/80 to-slate-900 rounded-2xl p-5 text-white shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-bold text-rose-300 tracking-wide">
                उधारी व खाता बही नियंत्रण (Market Credit & Aging Control)
              </span>
            </div>
            <h2 className="text-lg font-black tracking-tight">
              किसकी कितनी पेमेंट बाकी है एवं कितने समय से ड्यू है
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              बाजार की कुल बकाया राशि का दिन-वार वर्गीकरण, डिफॉल्टर अलर्ट, 1-क्लिक WhatsApp तगादा व एडमिन लेजर संशोधन
            </p>
          </div>

          <div className="text-right">
            <span className="text-xs text-slate-400 block font-medium">बाजार की कुल बाकी उधारी</span>
            <span className="text-2xl sm:text-3xl font-black font-mono text-amber-300">
              ₹{totalMarketOutstanding.toLocaleString('en-IN')}
            </span>
            <span className="text-[11px] text-slate-400 block mt-0.5">
              {retailersWithDue.length} दुकानों पर बाकी
            </span>
          </div>
        </div>

        {/* Aging Buckets Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-800">
          {/* Bucket 1: 0-7 Days */}
          <div
            onClick={() => setSelectedAgingFilter(selectedAgingFilter === 'CURRENT' ? 'ALL' : 'CURRENT')}
            className={`p-3 rounded-xl border transition cursor-pointer ${
              selectedAgingFilter === 'CURRENT'
                ? 'bg-emerald-950/80 border-emerald-400 shadow-sm'
                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-300 font-bold">🟢 0 - 7 दिन (सुरक्षित)</span>
              <Clock className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-xl font-black font-mono mt-1 text-white">
              ₹{bucketCurrent.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-emerald-200/80 mt-1">चालू सप्ताह की उधारी</div>
          </div>

          {/* Bucket 2: 8-15 Days */}
          <div
            onClick={() => setSelectedAgingFilter(selectedAgingFilter === 'DUE' ? 'ALL' : 'DUE')}
            className={`p-3 rounded-xl border transition cursor-pointer ${
              selectedAgingFilter === 'DUE'
                ? 'bg-amber-950/80 border-amber-400 shadow-sm'
                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-amber-300 font-bold">🟡 8 - 15 दिन (अवधि पार)</span>
              <Clock className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="text-xl font-black font-mono mt-1 text-white">
              ₹{bucketDue.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-amber-200/80 mt-1">तगादा आवश्यक</div>
          </div>

          {/* Bucket 3: 16-30 Days */}
          <div
            onClick={() => setSelectedAgingFilter(selectedAgingFilter === 'HIGH' ? 'ALL' : 'HIGH')}
            className={`p-3 rounded-xl border transition cursor-pointer ${
              selectedAgingFilter === 'HIGH'
                ? 'bg-orange-950/80 border-orange-400 shadow-sm'
                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-orange-300 font-bold">🟠 16 - 30 दिन (गंभीर)</span>
              <AlertTriangle className="w-3.5 h-3.5 text-orange-400" />
            </div>
            <div className="text-xl font-black font-mono mt-1 text-white">
              ₹{bucketHigh.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-orange-200/80 mt-1">सख्त फॉलो-अप आवश्यक</div>
          </div>

          {/* Bucket 4: 30+ Days */}
          <div
            onClick={() => setSelectedAgingFilter(selectedAgingFilter === 'CRITICAL' ? 'ALL' : 'CRITICAL')}
            className={`p-3 rounded-xl border transition cursor-pointer ${
              selectedAgingFilter === 'CRITICAL'
                ? 'bg-rose-950/80 border-rose-400 shadow-sm'
                : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-rose-300 font-bold">30+ दिन (अति-गंभीर / डिफॉल्ट)</span>
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
            </div>
            <div className="text-xl font-black font-mono mt-1 text-white">
              ₹{bucketCritical.toLocaleString('en-IN')}
            </div>
            <div className="text-[10px] text-rose-200/80 mt-1">सप्लाई रोकने की चेतावनी</div>
          </div>
        </div>

        {/* 6 Overdue Tiers Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 mt-3 pt-3 border-t border-slate-800/80 text-[11px]">
          {(
            [
              { key: 'DUE_SOON', label: '1. Due Soon' },
              { key: 'DUE_TODAY', label: '2. Due Today' },
              { key: 'OVERDUE_1_7', label: '3. 1–7 Days Overdue' },
              { key: 'OVERDUE_8_15', label: '4. 8–15 Days Overdue' },
              { key: 'OVERDUE_16_30', label: '5. 16–30 Days Overdue' },
              { key: 'OVERDUE_30_PLUS', label: '6. 30+ Days Critical' },
            ] as Array<{ key: OverdueTierKey; label: string }>
          ).map((t) => {
            const count = retailers.filter((r) => r.currentDue > 0 && getOverdueTier(r) === t.key).length;
            const active = selectedTierFilter === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSelectedTierFilter(active ? 'ALL' : t.key)}
                className={`p-2 rounded-lg border text-left cursor-pointer transition ${
                  active ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold' : 'bg-slate-900/50 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <div className="truncate">{t.label}</div>
                <div className="font-mono font-bold tabular-nums">{count} Shops</div>
              </button>
            );
          })}
        </div>
      </div>

      {creditMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex justify-between">
          <span>{creditMsg}</span>
          <button type="button" onClick={() => setCreditMsg(null)} className="underline cursor-pointer">बंद</button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-bold scrollbar-thin">
          {[
            { key: 'ALL', label: 'सभी उधारी खाते' },
            { key: 'CRITICAL', label: '🔴 30+ दिन अति-गंभीर' },
            { key: 'HIGH', label: '🟠 16-30 दिन' },
            { key: 'DUE', label: '🟡 8-15 दिन' },
            { key: 'CURRENT', label: '🟢 0-7 दिन' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setSelectedAgingFilter(tab.key as any)}
              className={`px-3 py-1.5 rounded-xl transition shrink-0 cursor-pointer ${
                selectedAgingFilter === tab.key
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {/* Beat selector */}
          <select
            value={selectedBeatFilter}
            onChange={e => setSelectedBeatFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-indigo-500 bg-white"
          >
            <option value="ALL">सभी बीट्स (All Routes)</option>
            {beats.map(b => (
              <option key={b.id} value={b.id}>
                {b.name.split(':')[0]}
              </option>
            ))}
          </select>

          <div className="relative min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="दुकानदार / फोन खोजें..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
          </div>
        </div>
      </div>

      {/* Retailers Aging Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <span>दुकानदार उधारी एवं भुगतान विलंब सूची (Credit Ledger & Overdue Status)</span>
            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
              {filteredRetailers.length} दुकानें
            </span>
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 uppercase tracking-wider text-[11px]">
                <th className="py-3 px-3">दुकानदार व गाँव</th>
                <th className="py-3 px-3">बीट / रूट</th>
                <th className="py-3 px-3">क्रेडिट सीमा</th>
                <th className="py-3 px-3 text-right">कुल बाकी उधारी (Due)</th>
                <th className="py-3 px-3">क्रेडिट उपयोग</th>
                <th className="py-3 px-3">⏱️ कितने दिन से बाकी</th>
                <th className="py-3 px-3 text-center">एक्शन व तगादा</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRetailers.map(r => {
                const days = getRetailerAgingDays(r);
                const cat = getAgingCategory(days);
                const percentUsed = Math.min(100, Math.round((r.currentDue / (r.creditLimit || 50000)) * 100));
                const beat = beats.find(b => b.id === r.beatId);

                return (
                  <tr key={r.id} className="hover:bg-slate-50 transition">
                    <td className="py-3 px-3">
                      <div className="font-bold text-slate-900">{r.shopName}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.ownerName} • फोन: {r.phone}
                      </div>
                      <div className="text-[10px] text-slate-400">{r.village}</div>
                    </td>
                    <td className="py-3 px-3 text-slate-600">
                      <span className="font-semibold text-slate-800">{beat?.name.split(':')[0] || 'बीट'}</span>
                    </td>
                    <td className="py-3 px-3 font-mono font-semibold text-slate-700">
                      ₹{(r.creditLimit ?? 0).toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-sm">
                      <span className={r.currentDue > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                        ₹{r.currentDue.toLocaleString('en-IN')}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <div className="w-24">
                        <div className="flex justify-between text-[10px] font-bold mb-0.5">
                          <span>{percentUsed}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              percentUsed > 90
                                ? 'bg-rose-600'
                                : percentUsed > 60
                                ? 'bg-amber-500'
                                : 'bg-emerald-500'
                            }`}
                            style={{ width: `${percentUsed}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      {r.currentDue <= 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          ✅ कोई उधारी नहीं (0 Due)
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold ${
                            cat === 'CRITICAL'
                              ? 'text-rose-700 font-bold'
                              : cat === 'HIGH'
                              ? 'text-orange-700 font-bold'
                              : cat === 'DUE'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          <span>{days} दिन से बकाया</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <div className="flex flex-wrap items-center justify-center gap-1.5">
                        {r.currentDue > 0 && (
                          <button
                            onClick={() => setWhatsappModalTarget(r)}
                            className="p-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                            title="WhatsApp पर तगादा / पेमेंट रिमाइंडर भेजें"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setReminderModalRetailer(r);
                            setReminderForm({
                              channel: 'CALL_FOLLOWUP',
                              notes: '',
                              invoiceNumber: '',
                              promiseDate: '',
                              promiseAmount: r.currentDue > 0 ? String(r.currentDue) : '',
                              disputeReason: '',
                              nextFollowUpDate: '',
                            });
                          }}
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition cursor-pointer"
                          title="Log Reminder / Promise-to-Pay / Dispute"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAgreementModalRetailer(r);
                            setAgreementForm((f) => ({
                              ...f,
                              creditLimit: r.creditLimit || 50000,
                              creditPeriodDays: r.allowedCreditDays || 15,
                              renewalNote: '',
                            }));
                          }}
                          className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition cursor-pointer"
                          title="Written Credit Terms Agreement"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={creditFileLoading}
                          onClick={async () => {
                            setCreditFileLoading(true);
                            const file = await fetchRetailerCreditFile(r.id);
                            setCreditFileLoading(false);
                            if (file) setCreditFileData(file);
                          }}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 transition cursor-pointer"
                          title="Export Complete Shopkeeper Credit File"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => openAdjustModal(r)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold border border-indigo-200 text-xs transition cursor-pointer"
                          title="उधारी घटाएं/बढ़ाएं या संशोधित करें"
                        >
                          लेजर एडजस्ट
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Written Credit Agreements & Overdue Reminders Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              Written Credit Agreements ({creditAgreements.length})
            </h4>
          </div>
          {creditAgreements.length === 0 ? (
            <p className="text-slate-500 py-4 text-center">No written credit agreements created yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {creditAgreements.map((ag) => (
                <div key={ag.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>{ag.agreementNumber} · {ag.shopName}</span>
                    <span className={ag.digitalAcknowledged ? 'text-emerald-700' : 'text-amber-700'}>
                      {ag.digitalAcknowledged ? 'Acknowledged' : 'Pending Ack'}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-600 tabular-nums">
                    Limit: ₹{(ag.creditLimit ?? 0).toLocaleString('en-IN')} · Terms: {ag.allowedCreditDays} Days · Ver: {ag.versionNumber}
                  </div>
                  <div className="text-[11px] text-slate-600">{ag.dueTerms}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
              <Bell className="w-4 h-4 text-amber-600" />
              Overdue Reminders, Promises &amp; Disputes ({paymentReminders.length})
            </h4>
          </div>
          {paymentReminders.length === 0 ? (
            <p className="text-slate-500 py-4 text-center">No reminder logs recorded yet.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {paymentReminders.slice(0, 20).map((rem) => (
                <div key={rem.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>{rem.shopName} · {rem.channel}</span>
                    <span className="font-mono text-[10px] text-slate-500">{rem.overdueTier}</span>
                  </div>
                  <div className="text-slate-700">{rem.messageSummary}</div>
                  {rem.promiseDate && (
                    <div className="text-[11px] text-emerald-700 font-semibold">
                      Promise-to-Pay: ₹{(rem.promiseAmount || 0).toLocaleString('en-IN')} on {rem.promiseDate}
                    </div>
                  )}
                  {rem.disputeReason && !rem.settlementNote && (
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] text-rose-700 font-semibold">Dispute: {rem.disputeReason}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          await resolvePaymentReminder(rem.id, 'Settled after ledger review in BUSY.');
                          setCreditMsg('Payment dispute marked settled.');
                        }}
                        className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold cursor-pointer"
                      >
                        Mark Settled
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: ADMIN BALANCE ADJUSTMENT */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">खाता बही उधारी संशोधन (Admin Balance Override)</h3>
                <p className="text-xs text-slate-300">{adjustTarget.shopName}</p>
              </div>
              <button
                onClick={() => setAdjustTarget(null)}
                className="p-1 rounded-full text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="p-5 space-y-4 text-xs">
              <div className="p-3 bg-slate-50 rounded-xl space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">दुकानदार:</span>
                  <span className="font-bold text-slate-900">{adjustTarget.ownerName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">वर्तमान लेजर उधारी:</span>
                  <span className="font-mono font-bold text-rose-700">
                    ₹{adjustTarget.currentDue.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  नई उधारी राशि दर्ज करें (New Due Balance) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={newDueAmount}
                  onChange={e => setNewDueAmount(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 font-mono font-bold text-base text-slate-900 focus:ring-2 focus:ring-indigo-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  यदि उधारी पूरी चुकता हो गई है तो 0 दर्ज करें।
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  संशोधन का कारण (Mandatory Audit Reason) *
                </label>
                <input
                  type="text"
                  required
                  value={adjustReason}
                  onChange={e => setAdjustReason(e.target.value)}
                  placeholder="उदा. नकद भुगतान दुकान पर प्राप्त हुआ / ट्रेड डिस्काउंट एडजस्ट..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {adjustSuccessMsg && (
                <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>उधारी सफलतापूर्वक अपडेट व ऑडिट लॉग में दर्ज!</span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 font-bold text-slate-600"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow-sm transition"
                >
                  सेव व लेजर अपडेट करें
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: WHATSAPP REMINDER PREVIEW */}
      {whatsappModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-emerald-800 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">WhatsApp पेमेंट तगादा रिमाइंडर</h3>
                <p className="text-xs text-emerald-200">{whatsappModalTarget.shopName}</p>
              </div>
              <button
                onClick={() => setWhatsappModalTarget(null)}
                className="p-1 rounded-full text-emerald-200 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  भेजा जाने वाला WhatsApp संदेश प्रिव्यू:
                </label>
                <textarea
                  readOnly
                  rows={9}
                  value={generateWhatsAppReminderText(whatsappModalTarget)}
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 font-mono text-slate-800 text-xs focus:outline-hidden"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <span className="text-[11px] text-slate-500">
                  📱 नंबर: +91 {whatsappModalTarget.whatsappNumber || whatsappModalTarget.phone}
                </span>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(generateWhatsAppReminderText(whatsappModalTarget));
                      setCopiedReminder(true);
                      setTimeout(() => setCopiedReminder(false), 2500);
                    }}
                    className="flex-1 sm:flex-none px-3 py-2 rounded-xl border border-slate-300 font-bold text-slate-700 cursor-pointer"
                  >
                    {copiedReminder ? 'कॉपी हो गया' : 'कॉपी करें'}
                  </button>
                  <a
                    href={`https://wa.me/91${(whatsappModalTarget.whatsappNumber || whatsappModalTarget.phone).replace(/\D/g, '')}?text=${encodeURIComponent(generateWhatsAppReminderText(whatsappModalTarget))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setWhatsappModalTarget(null)}
                    className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>WhatsApp पर भेजें</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: WRITTEN CREDIT AGREEMENT */}
      {agreementModalRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCreditBusy(true);
              const res = await createCreditAgreement({
                retailerId: agreementModalRetailer.id,
                ...agreementForm,
              });
              setCreditBusy(false);
              if (res.success) {
                setCreditMsg(`${agreementModalRetailer.shopName} के लिए Written Credit Agreement बन गया।`);
                setAgreementModalRetailer(null);
              } else {
                setCreditMsg(res.error || 'Agreement creation failed');
              }
            }}
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-xs"
          >
            <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Create Written Credit Terms Agreement</h3>
                <p className="text-xs text-slate-300">{agreementModalRetailer.shopName} ({agreementModalRetailer.ownerName})</p>
              </div>
              <button type="button" onClick={() => setAgreementModalRetailer(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Approved Credit Limit (₹)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={agreementForm.creditLimit}
                    onChange={(e) => setAgreementForm((f) => ({ ...f, creditLimit: Number(e.target.value) || 0 }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Credit Period (Days)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={agreementForm.creditPeriodDays}
                    onChange={(e) => setAgreementForm((f) => ({ ...f, creditPeriodDays: Number(e.target.value) || 15 }))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono font-bold"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Payment Due Terms</label>
                <input
                  type="text"
                  required
                  value={agreementForm.paymentDueTerms}
                  onChange={(e) => setAgreementForm((f) => ({ ...f, paymentDueTerms: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Late Payment &amp; Hold Policy</label>
                <input
                  type="text"
                  required
                  value={agreementForm.latePaymentTerms}
                  onChange={(e) => setAgreementForm((f) => ({ ...f, latePaymentTerms: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Dispute Resolution &amp; BUSY Accounting Clause</label>
                <input
                  type="text"
                  required
                  value={agreementForm.disputeResolutionProcess}
                  onChange={(e) => setAgreementForm((f) => ({ ...f, disputeResolutionProcess: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <label className="flex items-center gap-2 font-semibold text-slate-800">
                <input
                  type="checkbox"
                  checked={agreementForm.digitalAcknowledged}
                  onChange={(e) => setAgreementForm((f) => ({ ...f, digitalAcknowledged: e.target.checked }))}
                />
                Shopkeeper Physical / Pre-signed Acknowledgement Verified
              </label>
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setAgreementModalRetailer(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={creditBusy} className="px-5 py-2 rounded-xl bg-blue-600 text-white font-bold cursor-pointer">
                {creditBusy ? 'Saving...' : 'Issue Credit Agreement'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: PAYMENT REMINDER / PROMISE / DISPUTE */}
      {reminderModalRetailer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!reminderForm.notes.trim()) return;
              const days = getRetailerAgingDays(reminderModalRetailer);
              const tier = getOverdueTier(reminderModalRetailer);
              setCreditBusy(true);
              const res = await createPaymentReminder({
                retailerId: reminderModalRetailer.id,
                channel: reminderForm.channel,
                notes: reminderForm.notes.trim(),
                invoiceNumber: reminderForm.invoiceNumber.trim() || undefined,
                overdueDays: days,
                overdueTier: tier,
                outstandingAmount: reminderModalRetailer.currentDue,
                promiseDate: reminderForm.promiseDate || undefined,
                promiseAmount: reminderForm.promiseAmount ? Number(reminderForm.promiseAmount) : undefined,
                disputeReason: reminderForm.disputeReason.trim() || undefined,
                nextFollowUpDate: reminderForm.nextFollowUpDate || undefined,
              });
              setCreditBusy(false);
              if (res.success) {
                setCreditMsg(`Payment reminder logged for ${reminderModalRetailer.shopName}.`);
                setReminderModalRetailer(null);
              }
            }}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-xs"
          >
            <div className="bg-amber-900 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">Log Overdue Reminder / Promise / Dispute</h3>
                <p className="text-xs text-amber-200">{reminderModalRetailer.shopName} · Due ₹{reminderModalRetailer.currentDue.toLocaleString('en-IN')}</p>
              </div>
              <button type="button" onClick={() => setReminderModalRetailer(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Channel / Type</label>
                  <select
                    value={reminderForm.channel}
                    onChange={(e) => setReminderForm((f) => ({ ...f, channel: e.target.value as PaymentReminderRecord['channel'] }))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
                  >
                    <option value="CALL_FOLLOWUP">Call Follow-up</option>
                    <option value="WHATSAPP">WhatsApp Reminder</option>
                    <option value="SMS">SMS Notice</option>
                    <option value="WRITTEN_NOTICE">Written Legal Notice</option>
                    <option value="PROMISE_TO_PAY">Promise to Pay</option>
                    <option value="DISPUTE_LOG">Dispute Log</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">BUSY Invoice #</label>
                  <input
                    type="text"
                    value={reminderForm.invoiceNumber}
                    onChange={(e) => setReminderForm((f) => ({ ...f, invoiceNumber: e.target.value }))}
                    placeholder="Optional"
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Promise Date</label>
                  <input
                    type="date"
                    value={reminderForm.promiseDate}
                    onChange={(e) => setReminderForm((f) => ({ ...f, promiseDate: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Promise Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={reminderForm.promiseAmount}
                    onChange={(e) => setReminderForm((f) => ({ ...f, promiseAmount: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Summary / Remarks *</label>
                <textarea
                  rows={2}
                  required
                  value={reminderForm.notes}
                  onChange={(e) => setReminderForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="दुकानदार से हुई बातचीत व भुगतान वादे का विवरण..."
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Dispute Reason (if disputed)</label>
                <input
                  type="text"
                  value={reminderForm.disputeReason}
                  onChange={(e) => setReminderForm((f) => ({ ...f, disputeReason: e.target.value }))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300"
                />
              </div>
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setReminderModalRetailer(null)} className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={creditBusy} className="px-5 py-2 rounded-xl bg-amber-600 text-white font-bold cursor-pointer">
                {creditBusy ? 'Saving...' : 'Save Reminder Log'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 5: EXPORTABLE SHOPKEEPER CREDIT FILE */}
      {creditFileData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden max-h-[90vh] flex flex-col text-xs">
            <div className="bg-slate-900 p-4 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm">
                  Shopkeeper Credit &amp; Evidence File — {(creditFileData.retailer as Retailer)?.shopName}
                </h3>
                <p className="text-[11px] text-slate-300">
                  Generated: {new Date(String(creditFileData.generatedAt || '')).toLocaleString('en-IN')}
                </p>
              </div>
              <button type="button" onClick={() => setCreditFileData(null)} className="cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 font-semibold">
                {String(creditFileData.busyDisclaimer || '')}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Agreements</div>
                  <div className="font-bold text-sm">{Array.isArray(creditFileData.agreements) ? creditFileData.agreements.length : 0}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Orders / Invoices</div>
                  <div className="font-bold text-sm">{Array.isArray(creditFileData.orders) ? creditFileData.orders.length : 0}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Delivery Proofs</div>
                  <div className="font-bold text-sm">{Array.isArray(creditFileData.deliveryProofs) ? creditFileData.deliveryProofs.length : 0}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500">Reminders &amp; Payments</div>
                  <div className="font-bold text-sm">
                    {(Array.isArray(creditFileData.reminders) ? creditFileData.reminders.length : 0)} / {(Array.isArray(creditFileData.payments) ? creditFileData.payments.length : 0)}
                  </div>
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([JSON.stringify(creditFileData, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `credit_file_${(creditFileData.retailer as Retailer)?.id || 'shop'}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Download Complete JSON Dossier
              </button>
              <button
                type="button"
                onClick={() => setCreditFileData(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
