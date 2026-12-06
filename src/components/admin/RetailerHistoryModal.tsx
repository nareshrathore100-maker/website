import React, { useState } from 'react';
import {
  X,
  History,
  Store,
  Calendar,
  ShoppingBag,
  IndianRupee,
  RotateCcw,
  CheckCircle2,
  Clock,
  Truck,
  Eye,
} from 'lucide-react';
import { Retailer, Order, PaymentCollection, ReturnEntry } from '../../types';

interface RetailerHistoryModalProps {
  retailer: Retailer | null;
  isOpen: boolean;
  onClose: () => void;
  orders: Order[];
  payments: PaymentCollection[];
  returns: ReturnEntry[];
  onViewOrderInvoice: (order: Order) => void;
}

export const RetailerHistoryModal: React.FC<RetailerHistoryModalProps> = ({
  retailer,
  isOpen,
  onClose,
  orders,
  payments,
  returns,
  onViewOrderInvoice,
}) => {
  const [activeTab, setActiveTab] = useState<'ORDERS' | 'PAYMENTS' | 'RETURNS'>('ORDERS');

  if (!isOpen || !retailer) return null;

  // Filter records for this retailer
  const retailerOrders = orders.filter(o => o.retailerId === retailer.id);
  const retailerPayments = payments.filter(p => p.retailerId === retailer.id);
  const retailerReturns = returns.filter(r => r.retailerId === retailer.id);

  const totalOrderedValue = retailerOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const totalPaidValue = retailerPayments.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-indigo-400" />
            <div>
              <h3 className="font-bold text-sm">
                दुकानदार बहीखाता व संपूर्ण इतिहास (Shopkeeper Ledger & History)
              </h3>
              <p className="text-[11px] text-slate-400">
                {retailer.shopName} • मालिक: {retailer.ownerName} • फोन: +91 {retailer.phone}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Financial Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-slate-50 border-b border-slate-200 text-xs">
          <div className="p-3 bg-white rounded-xl border border-slate-200">
            <span className="text-slate-500 block text-[10px] uppercase font-semibold">कुल कुल खरीद (Orders)</span>
            <span className="font-mono font-bold text-slate-900 text-sm">
              ₹{totalOrderedValue.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">{retailerOrders.length} आर्डर्स</span>
          </div>

          <div className="p-3 bg-white rounded-xl border border-slate-200">
            <span className="text-slate-500 block text-[10px] uppercase font-semibold">कुल भुगतान (Paid)</span>
            <span className="font-mono font-bold text-emerald-700 text-sm">
              ₹{totalPaidValue.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">{retailerPayments.length} भुगतान</span>
          </div>

          <div className="p-3 bg-white rounded-xl border border-slate-200">
            <span className="text-slate-500 block text-[10px] uppercase font-semibold">वर्तमान बकाया (Current Due)</span>
            <span className="font-mono font-bold text-rose-600 text-sm">
              ₹{retailer.currentDue.toLocaleString('en-IN')}
            </span>
            <span className="text-[10px] text-slate-400 block mt-0.5">देय राशि</span>
          </div>

          <div className="p-3 bg-white rounded-xl border border-slate-200">
            <span className="text-slate-500 block text-[10px] uppercase font-semibold">क्रेडिट सीमा (Credit Limit)</span>
            <span className="font-mono font-bold text-indigo-700 text-sm">
              ₹{(retailer.creditLimit ?? 0).toLocaleString('en-IN')}
            </span>
            <span
              className={`text-[10px] font-bold block mt-0.5 ${
                (retailer.currentDue ?? 0) > (retailer.creditLimit ?? 0) ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {(retailer.currentDue ?? 0) > (retailer.creditLimit ?? 0) ? 'सीमा पार (Over Limit)' : 'सीमा के अंदर सुरक्षित'}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 bg-white px-6 pt-3 gap-2">
          <button
            onClick={() => setActiveTab('ORDERS')}
            className={`pb-2.5 px-3 font-bold text-xs flex items-center gap-1.5 border-b-2 transition ${
              activeTab === 'ORDERS'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>आर्डर्स इतिहास ({retailerOrders.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('PAYMENTS')}
            className={`pb-2.5 px-3 font-bold text-xs flex items-center gap-1.5 border-b-2 transition ${
              activeTab === 'PAYMENTS'
                ? 'border-emerald-600 text-emerald-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <IndianRupee className="w-4 h-4" />
            <span>भुगतान पावती ({retailerPayments.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('RETURNS')}
            className={`pb-2.5 px-3 font-bold text-xs flex items-center gap-1.5 border-b-2 transition ${
              activeTab === 'RETURNS'
                ? 'border-rose-600 text-rose-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>माल वापसी व क्रेडिट ({retailerReturns.length})</span>
          </button>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* ORDERS TAB */}
          {activeTab === 'ORDERS' && (
            <div>
              {retailerOrders.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p>इस दुकानदार का कोई आर्डर इतिहास उपलब्ध नहीं है।</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                      <tr>
                        <th className="py-2.5 px-3">आर्डर सं.</th>
                        <th className="py-2.5 px-3">दिनांक</th>
                        <th className="py-2.5 px-3">स्रोत (Source)</th>
                        <th className="py-2.5 px-3">आइटम्स</th>
                        <th className="py-2.5 px-3 text-right">कुल बिल (₹)</th>
                        <th className="py-2.5 px-3 text-center">स्थिति</th>
                        <th className="py-2.5 px-3 text-center">बिल</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {retailerOrders.map(order => (
                        <tr key={order.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">
                            {order.orderNumber}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {new Date(order.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {order.placedByRole === 'RETAILER' ? '🏪 दुकानदार सेल्फ' : order.salesmanName}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {order.items.length} उत्पाद
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                            ₹{order.totalAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                order.status === 'DELIVERED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {order.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <button
                              onClick={() => onViewOrderInvoice(order)}
                              className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-md font-bold text-[11px] flex items-center gap-1 mx-auto"
                            >
                              <Eye className="w-3 h-3" /> देखें
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PAYMENTS TAB */}
          {activeTab === 'PAYMENTS' && (
            <div>
              {retailerPayments.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <IndianRupee className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p>इस दुकानदार से कोई भुगतान रिकॉर्ड नहीं मिला।</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                      <tr>
                        <th className="py-2.5 px-3">रसीद सं.</th>
                        <th className="py-2.5 px-3">दिनांक</th>
                        <th className="py-2.5 px-3">कलेक्टर</th>
                        <th className="py-2.5 px-3">मोड</th>
                        <th className="py-2.5 px-3">विवरण / Txn ID</th>
                        <th className="py-2.5 px-3 text-right">जमा राशि (₹)</th>
                        <th className="py-2.5 px-3 text-center">स्थिति</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {retailerPayments.map(p => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{p.receiptNumber}</td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {new Date(p.timestamp).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 px-3 text-slate-700">
                            {p.collectorName} ({p.collectedByRole})
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 font-bold text-[10px]">
                              {p.mode}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">
                            {p.upiTxnId || p.chequeNumber || 'Cash Received'}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                            ₹{p.amount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* RETURNS TAB */}
          {activeTab === 'RETURNS' && (
            <div>
              {retailerReturns.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <RotateCcw className="w-8 h-8 mx-auto mb-2 opacity-40" />
                  <p>कोई माल वापसी या क्रेडिट नोट रिकॉर्ड नहीं है।</p>
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px]">
                      <tr>
                        <th className="py-2.5 px-3">दिनांक</th>
                        <th className="py-2.5 px-3">वापस प्रोडक्ट</th>
                        <th className="py-2.5 px-3">मात्रा</th>
                        <th className="py-2.5 px-3">कारण</th>
                        <th className="py-2.5 px-3 text-right">क्रेडिट मूल्य (₹)</th>
                        <th className="py-2.5 px-3 text-center">स्थिति</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {retailerReturns.map(r => (
                        <tr key={r.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 text-slate-600">
                            {new Date(r.timestamp).toLocaleDateString()}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{r.productName}</td>
                          <td className="py-2.5 px-3">{r.quantity}</td>
                          <td className="py-2.5 px-3 text-slate-600">{r.reason}</td>
                          <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                            ₹{r.creditAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                r.status === 'APPROVED'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs"
          >
            बंद करें (Close)
          </button>
        </div>
      </div>
    </div>
  );
};
