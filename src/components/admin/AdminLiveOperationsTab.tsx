import React, { useState } from 'react';
import {
  Clock,
  Package,
  FileText,
  Truck,
  Users,
  Search,
  ArrowRight,
  MapPin,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { Order, UserRole } from '../../types';
import { SafeImage } from '../common/SafeImage';

interface AdminLiveOperationsTabProps {
  onOpenOrderInvoice: (order: Order) => void;
  onSimulateRole: (role: UserRole) => void;
}

export const AdminLiveOperationsTab: React.FC<AdminLiveOperationsTabProps> = ({
  onOpenOrderInvoice,
  onSimulateRole,
}) => {
  const { orders, users, payments, shopVisits, beats } = useApp();

  const [activeSubTab, setActiveSubTab] = useState<'ALL' | 'PACKING' | 'BILLING' | 'DELIVERY' | 'STAFF'>(
    'ALL'
  );
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Pending Packing Orders
  const pendingPackingOrders = orders.filter(
    o => o.status === 'PENDING_PACKING' || o.status === 'PACKING_IN_PROGRESS'
  );

  // 2. Pending Billing Orders
  const pendingBillingOrders = orders.filter(
    o => o.status === 'PACKED' || o.status === 'PENDING_BILLING'
  );

  // 3. Out for Delivery Orders
  const outForDeliveryOrders = orders.filter(
    o => o.status === 'OUT_FOR_DELIVERY' || o.status === 'BILLED_DISPATCHED'
  );

  const calculateAging = (dateStr: string) => {
    try {
      const orderTime = new Date(dateStr).getTime();
      const now = Date.now();
      const diffMinutes = Math.max(1, Math.floor((now - orderTime) / 60000));

      if (diffMinutes < 60) {
        return {
          text: `${diffMinutes} मिनट से पेंडिंग`,
          minutes: diffMinutes,
          severity: diffMinutes > 40 ? 'HIGH' : diffMinutes > 20 ? 'MEDIUM' : 'NORMAL',
        };
      }
      const hours = Math.floor(diffMinutes / 60);
      const remMin = diffMinutes % 60;
      return {
        text: `${hours} घंटा ${remMin > 0 ? `${remMin} मि.` : ''} से पेंडिंग`,
        minutes: diffMinutes,
        severity: 'CRITICAL',
      };
    } catch {
      return { text: 'लंबित', minutes: 15, severity: 'NORMAL' };
    }
  };

  const filterList = (list: Order[]) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      o =>
        o.orderNumber.toLowerCase().includes(q) ||
        o.retailerName.toLowerCase().includes(q) ||
        o.village.toLowerCase().includes(q) ||
        o.salesmanName.toLowerCase().includes(q)
    );
  };

  const internalStaff = users.filter(u => u.role !== 'RETAILER');

  const canSimulate = (role: UserRole): role is 'PACKER' | 'BILLER' | 'DELIVERY_BOY' | 'SALESMAN' =>
    role === 'PACKER' || role === 'BILLER' || role === 'DELIVERY_BOY' || role === 'SALESMAN';

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900 rounded-2xl p-5 text-white border border-slate-800 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-emerald-300 tracking-wide mb-1">
              लाइव कंपनी वर्कफ़्लो मॉनिटर (Real-time Operations Monitor)
            </div>
            <h2 className="text-lg font-black tracking-tight">
              कौन क्या काम कर रहा है एवं कौन सा काम कितने समय से पेंडिंग है
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              सेल आर्डर बुकिंग से लेकर वेयरहाउस पैकिंग, BUSY बिलिंग व टेम्पो डिलीवरी तक प्रत्येक चरण की वास्तविक स्थिति व लंबित समय
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSimulateRole('PACKER')}
              className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Package className="w-3.5 h-3.5" />
              <span>पैकर डेस्क खोलें</span>
            </button>
            <button
              type="button"
              onClick={() => onSimulateRole('BILLER')}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>बिलर डेस्क खोलें</span>
            </button>
            <button
              type="button"
              onClick={() => onSimulateRole('DELIVERY_BOY')}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>डिलीवरी डेस्क खोलें</span>
            </button>
          </div>
        </div>

        {/* 4 Pipeline Stage Counters */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-5 pt-4 border-t border-slate-800">
          <button
            type="button"
            onClick={() => setActiveSubTab('PACKING')}
            className={`p-3 rounded-xl border text-left transition cursor-pointer ${
              activeSubTab === 'PACKING'
                ? 'bg-purple-950/80 border-purple-400'
                : 'bg-slate-800/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-purple-300 font-bold">1. वेयरहाउस पैकिंग</span>
              <Package className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-black font-mono mt-1 text-white tabular-nums">
              {pendingPackingOrders.length} आर्डर
            </div>
            <div className="text-[11px] text-purple-200/80 mt-1">
              {pendingPackingOrders.length > 0 ? 'माल चेकिंग व पैकिंग बाकी' : 'सभी आर्डर पैक हैं'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('BILLING')}
            className={`p-3 rounded-xl border text-left transition cursor-pointer ${
              activeSubTab === 'BILLING'
                ? 'bg-amber-950/80 border-amber-400'
                : 'bg-slate-800/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-amber-300 font-bold">2. BUSY बिलिंग</span>
              <FileText className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl font-black font-mono mt-1 text-white tabular-nums">
              {pendingBillingOrders.length} आर्डर
            </div>
            <div className="text-[11px] text-amber-200/80 mt-1">
              {pendingBillingOrders.length > 0 ? 'पैक हो चुके, बिल बनना बाकी' : 'बिलिंग अप-टू-डेट'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('DELIVERY')}
            className={`p-3 rounded-xl border text-left transition cursor-pointer ${
              activeSubTab === 'DELIVERY'
                ? 'bg-blue-950/80 border-blue-400'
                : 'bg-slate-800/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-blue-300 font-bold">3. रास्ते में डिलीवरी</span>
              <Truck className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-black font-mono mt-1 text-white tabular-nums">
              {outForDeliveryOrders.length} आर्डर
            </div>
            <div className="text-[11px] text-blue-200/80 mt-1">
              टेम्पो गाड़ी में लोड व ऑन रूट
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('STAFF')}
            className={`p-3 rounded-xl border text-left transition cursor-pointer ${
              activeSubTab === 'STAFF'
                ? 'bg-emerald-950/80 border-emerald-400'
                : 'bg-slate-800/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs">
              <span className="text-emerald-300 font-bold">4. फील्ड व स्टाफ</span>
              <Users className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black font-mono mt-1 text-white tabular-nums">
              {internalStaff.filter(u => u.status === 'ACTIVE').length} सक्रिय
            </div>
            <div className="text-[11px] text-emerald-200/80 mt-1">
              कुल {internalStaff.length} स्टाफ सदस्य
            </div>
          </button>
        </div>
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-bold">
          {[
            { key: 'ALL', label: 'सभी लाइव कार्य (All Live)' },
            { key: 'PACKING', label: `पैकिंग पेंडिंग (${pendingPackingOrders.length})` },
            { key: 'BILLING', label: `बिलिंग पेंडिंग (${pendingBillingOrders.length})` },
            { key: 'DELIVERY', label: `डिलीवरी ऑन रूट (${outForDeliveryOrders.length})` },
            { key: 'STAFF', label: `स्टाफ कार्य स्थिति (${internalStaff.length})` },
          ].map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveSubTab(tab.key as typeof activeSubTab)}
              className={`px-3 py-1.5 rounded-xl transition shrink-0 cursor-pointer whitespace-nowrap ${
                activeSubTab === tab.key
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="आर्डर सं. / दुकानदार / स्टाफ खोजें..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
          />
        </div>
      </div>

      {/* SECTION 1: PACKING QUEUE */}
      {(activeSubTab === 'ALL' || activeSubTab === 'PACKING') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">
                वेयरहाउस पैकिंग पेंडिंग क्यू ({pendingPackingOrders.length} लंबित)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                सेल आर्डर बुक हो चुका है, लेकिन गोदाम में पैकर द्वारा पेटी/थैली पैक करना बाकी है
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSimulateRole('PACKER')}
              className="text-xs font-bold text-purple-700 hover:text-purple-900 underline flex items-center gap-1 cursor-pointer"
            >
              <span>पैकर डेस्क से पैक करें</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {filterList(pendingPackingOrders).length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              कोई आर्डर पैकिंग के लिए लंबित नहीं है। वेयरहाउस का कार्य पूर्ण है।
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                    <th className="py-2.5 px-3">आर्डर सं.</th>
                    <th className="py-2.5 px-3">दुकानदार व गाँव</th>
                    <th className="py-2.5 px-3">बुकिंग कर्ता</th>
                    <th className="py-2.5 px-3">सामान विवरण</th>
                    <th className="py-2.5 px-3">मोड / पैकर</th>
                    <th className="py-2.5 px-3">कितने समय से पेंडिंग</th>
                    <th className="py-2.5 px-3 text-center">एक्शन</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filterList(pendingPackingOrders).map(o => {
                    const aging = calculateAging(o.createdAt);
                    return (
                      <tr key={o.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-3 font-mono font-bold text-slate-900">
                          {o.orderNumber}
                          {o.isEmergency && (
                            <span className="block text-[10px] text-rose-600 font-bold">इमरजेंसी</span>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{o.retailerName}</div>
                          <div className="text-[11px] text-slate-500">{o.village}</div>
                        </td>
                        <td className="py-3 px-3 text-slate-700">
                          {o.placedByRole === 'RETAILER' ? (
                            <span className="text-teal-700 font-bold">दुकानदार ऑनलाइन</span>
                          ) : (
                            <span>सेल्समैन: {o.salesmanName}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-slate-600">
                          {o.orderMode === 'PHOTO' ? (
                            <span className="font-semibold text-indigo-700">Handwritten Photo ({o.photoPages?.length || 1}p)</span>
                          ) : (
                            <>
                              <span className="font-semibold">{o.items.length} उत्पाद</span>
                              <span className="text-[10px] text-slate-400 block truncate max-w-xs">
                                {o.items.map(i => `${i.quantity}x ${i.productName.split(' ')[0]}`).join(', ')}
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-3 px-3 text-xs font-semibold text-slate-700">
                          {o.packerName || 'Unassigned'}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-bold ${
                              aging.severity === 'CRITICAL'
                                ? 'text-rose-700'
                                : aging.severity === 'HIGH'
                                ? 'text-amber-700'
                                : 'text-purple-800'
                            }`}
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>{aging.text}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => onOpenOrderInvoice(o)}
                            className="px-3 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                          >
                            ऑर्डर देखें
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2: BILLING QUEUE */}
      {(activeSubTab === 'ALL' || activeSubTab === 'BILLING') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-black text-slate-900">
                बिलर पेंडिंग क्यू ({pendingBillingOrders.length} आर्डर)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                गोदाम में माल पैक हो चुका है, अब बिलर द्वारा BUSY सॉफ्टवेयर में बिल नंबर डालना व डिस्पैच लिंक करना बाकी है
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSimulateRole('BILLER')}
              className="text-xs font-bold text-amber-800 hover:text-amber-950 underline flex items-center gap-1 cursor-pointer"
            >
              <span>बिलर डेस्क खोलें</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {filterList(pendingBillingOrders).length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-xs border border-dashed border-slate-200 rounded-xl">
              कोई आर्डर बिलिंग के लिए लंबित नहीं है। सभी पैक आर्डर्स का बिल बन चुका है।
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                    <th className="py-2.5 px-3">आर्डर सं.</th>
                    <th className="py-2.5 px-3">दुकानदार</th>
                    <th className="py-2.5 px-3">पैकर व नग विवरण</th>
                    <th className="py-2.5 px-3">BUSY 21 रेफरेंस</th>
                    <th className="py-2.5 px-3">पैकिंग के बाद बीता समय</th>
                    <th className="py-2.5 px-3 text-center">एक्शन</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filterList(pendingBillingOrders).map(o => {
                    const aging = calculateAging(o.packedAt || o.createdAt);
                    return (
                      <tr key={o.id} className="hover:bg-slate-50 transition">
                        <td className="py-3 px-3 font-mono font-bold text-slate-900">{o.orderNumber}</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">{o.retailerName}</div>
                          <div className="text-[11px] text-slate-500">{o.village}</div>
                        </td>
                        <td className="py-3 px-3 text-purple-900">
                          <div className="font-bold">कुल {o.totalNagCount || o.packedBoxesCount || 1} नग</div>
                          <div className="text-[10px] text-purple-700 font-mono">
                            {o.packedBoxesCount || 0} कार्टन · {o.packedTheliCount || 0} थैली · {o.packedKattaCount || 0} कट्टा
                          </div>
                          <div className="text-[10px] text-slate-500">पैकर: {o.packerName || 'वेयरहाउस'}</div>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-700">
                          {o.busyInvoiceNumber || 'BUSY PDF बाकी'}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-800">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{aging.text}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => onOpenOrderInvoice(o)}
                            className="px-3 py-1 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-lg text-xs font-black transition cursor-pointer"
                          >
                            विवरण देखें
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SECTION 2B: DELIVERY ON ROUTE */}
      {(activeSubTab === 'ALL' || activeSubTab === 'DELIVERY') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900">
              रास्ते में डिलीवरी ({outForDeliveryOrders.length} आर्डर)
            </h3>
            <button
              type="button"
              onClick={() => onSimulateRole('DELIVERY_BOY')}
              className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>डिलीवरी डेस्क खोलें</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {filterList(outForDeliveryOrders).length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">अभी कोई आर्डर रास्ते में नहीं है।</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {filterList(outForDeliveryOrders).map(o => (
                <div key={o.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5">
                  <div className="flex justify-between font-mono font-bold">
                    <span className="text-slate-900">{o.orderNumber}</span>
                    <span className="text-indigo-700">{o.busyInvoiceNumber || 'Dispatched'}</span>
                  </div>
                  <div className="font-bold text-slate-800">{o.retailerName}</div>
                  <div className="text-[11px] text-slate-500">
                    {o.village} · ड्राइवर: {o.deliveryBoyName || 'असाइन बाकी'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SECTION 3: LIVE SQLITE STAFF WORK STATUS */}
      {(activeSubTab === 'ALL' || activeSubTab === 'STAFF') && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>वास्तविक स्टाफ कार्य स्थिति ({internalStaff.length} कर्मचारी — Live DB)</span>
            </h3>
            <p className="text-xs text-slate-500">
              डेटाबेस में दर्ज प्रत्येक सक्रिय कर्मचारी का वर्तमान कार्य, बीट/वाहन एवं ऑर्डर/वसूली योगदान
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {internalStaff
              .filter(u => {
                if (!searchQuery.trim()) return true;
                const q = searchQuery.toLowerCase();
                return (
                  u.name.toLowerCase().includes(q) ||
                  u.role.toLowerCase().includes(q) ||
                  (u.phone || '').includes(q)
                );
              })
              .map(u => {
                const userOrders = orders.filter(
                  o =>
                    o.salesmanId === u.id ||
                    o.packerId === u.id ||
                    o.billerId === u.id ||
                    o.deliveryBoyId === u.id
                );
                const userCollections = payments
                  .filter(p => p.collectorName === u.name && p.status !== 'REJECTED' && p.status !== 'REVERSED')
                  .reduce((s, p) => s + p.amount, 0);
                const userVisits = shopVisits.filter(v => v.salesmanId === u.id).length;
                const beatName = beats.find(b => b.id === u.assignedBeat)?.name;

                return (
                  <div
                    key={u.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <SafeImage
                          src={u.avatar}
                          alt={u.name}
                          fallbackText={u.name}
                          className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <h4 className="font-bold text-slate-900 truncate">{u.name}</h4>
                          <span className="text-[10px] text-slate-500 font-mono">
                            {u.role} · {u.phone}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold shrink-0 ${
                          u.status === 'ACTIVE' && !u.isBlocked ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {u.isBlocked ? 'BLOCKED' : u.status}
                      </span>
                    </div>

                    <div className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200 space-y-1">
                      <div className="font-semibold text-slate-900">
                        {u.currentTaskLabel ||
                          (beatName
                            ? `बीट: ${beatName}`
                            : u.assignedVehicle
                            ? `वाहन: ${u.assignedVehicle}`
                            : 'सामान्य संचालन ड्यूटी')}
                      </div>
                      {u.currentLocation?.address && (
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                          <span className="truncate">{u.currentLocation.address}</span>
                        </div>
                      )}
                      {u.lastActivityAt && (
                        <div className="text-[10px] text-slate-400 font-mono">
                          अंतिम गतिविधि: {new Date(u.lastActivityAt).toLocaleString('hi-IN')}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[11px] pt-1 text-slate-600 font-mono tabular-nums">
                      <span>
                        ऑर्डर: <strong className="text-slate-900">{userOrders.length}</strong>
                      </span>
                      <span>
                        {u.role === 'SALESMAN'
                          ? `विज़िट: ${userVisits}`
                          : `वसूली: ₹${userCollections.toLocaleString('en-IN')}`}
                      </span>
                    </div>

                    {canSimulate(u.role) && (
                      <button
                        type="button"
                        onClick={() => onSimulateRole(u.role)}
                        className="w-full py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold text-[11px] transition cursor-pointer"
                      >
                        डेस्क खोलें
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        </div>
      )}
    </div>
  );
};
