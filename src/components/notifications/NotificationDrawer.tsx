import React, { useState } from 'react';
import { X, CheckCheck, Bell, MessageSquare, Send, Smartphone, Sparkles, BellRing } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { AppNotification } from '../../types';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({ isOpen, onClose }) => {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useApp();
  const [selectedNotif, setSelectedNotif] = useState<AppNotification | null>(null);
  const [simulatedSent, setSimulatedSent] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<string>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  if (!isOpen) return null;

  const handleSimulateApiSend = (channel: 'WHATSAPP' | 'SMS', notif: AppNotification) => {
    setSimulatedSent(`${channel} API dispatched to queue for: ${notif.title}`);
    setTimeout(() => {
      setSimulatedSent(null);
    }, 4000);
  };

  const handleRequestDevicePush = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setPushStatus(res);
    } catch {
      // ignore unsupported permission errors
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-xs flex justify-end" role="dialog" aria-modal="true" aria-label="Notifications">
      <div className="w-full sm:max-w-md bg-[var(--erp-surface)] text-[var(--erp-text)] h-full shadow-2xl flex flex-col border-l border-[var(--erp-border)]">
        {/* Header */}
        <div className="p-3.5 sm:p-4 border-b border-[var(--erp-border)] flex items-center justify-between bg-[var(--erp-surface-2)] pt-[max(0.875rem,env(safe-area-inset-top))]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-[var(--erp-text)] text-sm truncate">सूचनाएं व अलर्ट (Notifications)</h2>
              <p className="text-xs text-[var(--erp-muted)] truncate">Real-time ERP events &amp; messaging</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-xs text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 font-semibold px-2.5 min-h-[40px] rounded-lg hover:bg-indigo-50 transition cursor-pointer"
            >
              सब पढ़ें
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[var(--erp-muted)] hover:text-[var(--erp-text)] hover:bg-[var(--erp-border)]/40 transition cursor-pointer"
              aria-label="Close notifications"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Optional Device Push Opt-in (User-Initiated Only) */}
        {pushStatus === 'default' && (
          <div className="bg-indigo-50 dark:bg-indigo-950/40 border-b border-indigo-200 dark:border-indigo-900 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <BellRing className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
              <p className="text-indigo-950 dark:text-indigo-200 leading-snug">
                नए ऑर्डर, पैकिंग और डिलीवरी अलर्ट मोबाइल/ब्राउज़र पर तुरंत पाने के लिए अलर्ट चालू करें।
              </p>
            </div>
            <button
              type="button"
              onClick={handleRequestDevicePush}
              className="shrink-0 px-3 py-1.5 min-h-[36px] rounded-lg bg-indigo-600 text-white font-bold text-[11px] hover:bg-indigo-700 cursor-pointer"
            >
              Allow Alerts
            </button>
          </div>
        )}

        {/* API Architecture Notice Banner */}
        <div className="bg-amber-50/90 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-900 px-4 py-2.5 flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
          <Smartphone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="leading-snug">
            <strong>सूचना आर्किटेक्चर:</strong> इवेंट्स ऐप में तुरंत दर्ज होते हैं। लाइव SMS / WhatsApp संदेश संबंधित APIs (Gupshup / Twilio / Fast2SMS) कनेक्ट होने पर वास्तविक रूप से भेजे जाते हैं।
          </p>
        </div>

        {simulatedSent && (
          <div className="mx-4 mt-3 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
            <CheckCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{simulatedSent}</span>
          </div>
        )}

        {/* List of Notifications */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="text-center py-16 text-[var(--erp-muted)]">
              <Bell className="w-10 h-10 mx-auto mb-2 opacity-30" />
              <p className="text-sm font-medium">कोई नई सूचना नहीं है</p>
            </div>
          ) : (
            notifications.map(item => (
              <div
                key={item.id}
                onClick={() => {
                  markNotificationRead(item.id);
                  setSelectedNotif(item);
                }}
                className={`p-3.5 rounded-xl border transition cursor-pointer text-left ${
                  item.isRead
                    ? 'bg-[var(--erp-surface)] border-[var(--erp-border)] hover:border-slate-300'
                    : 'bg-indigo-50/50 dark:bg-indigo-950/20 border-indigo-200 dark:border-indigo-800 shadow-xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      item.type === 'EMERGENCY'
                        ? 'bg-rose-100 text-rose-700'
                        : item.type === 'BILLING'
                        ? 'bg-blue-100 text-blue-700'
                        : item.type === 'DELIVERY'
                        ? 'bg-emerald-100 text-emerald-700'
                        : item.type === 'PAYMENT'
                        ? 'bg-purple-100 text-purple-700'
                        : item.type === 'SCHEME'
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.type}
                  </span>
                  <span className="text-[11px] text-[var(--erp-muted)] font-medium">{item.timestamp}</span>
                </div>

                <h4 className="font-bold text-xs text-[var(--erp-text)] mt-2">{item.title}</h4>
                <p className="text-xs text-[var(--erp-muted)] mt-1 leading-relaxed">{item.hindiMessage || item.message}</p>

                {(item.whatsappPreview || item.smsPreview) && (
                  <div className="mt-2.5 pt-2 border-t border-[var(--erp-border)] flex items-center justify-between text-[11px] text-[var(--erp-muted)]">
                    <span className="flex items-center gap-1 text-emerald-600 font-medium">
                      <MessageSquare className="w-3.5 h-3.5" /> WhatsApp / SMS तैयार
                    </span>
                    <span className="text-indigo-600 dark:text-indigo-400 hover:underline">प्रीव्यू देखें →</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Preview Modal for selected notification WhatsApp/SMS */}
        {selectedNotif && (selectedNotif.whatsappPreview || selectedNotif.smsPreview) && (
          <div className="p-4 border-t border-[var(--erp-border)] bg-[var(--erp-surface-2)] space-y-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[var(--erp-text)] flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" />
                API संदेश टेम्पलेट (Template Preview)
              </span>
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                className="text-xs text-[var(--erp-muted)] hover:text-[var(--erp-text)] min-h-[36px] px-2 cursor-pointer"
              >
                बंद करें
              </button>
            </div>

            {selectedNotif.whatsappPreview && (
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-950 font-sans">
                <div className="font-bold text-[11px] text-emerald-800 mb-1 flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" /> WhatsApp Webhook Template:
                </div>
                <p className="italic bg-white/70 p-2 rounded-lg border border-emerald-100">
                  &ldquo;{selectedNotif.whatsappPreview}&rdquo;
                </p>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSimulateApiSend('WHATSAPP', selectedNotif)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 min-h-[36px] rounded text-[11px] font-semibold flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> टेस्ट API पेलोड भेजें
                  </button>
                </div>
              </div>
            )}

            {selectedNotif.smsPreview && (
              <div className="p-3 bg-blue-50 rounded-xl border border-blue-200 text-xs text-blue-950 font-sans">
                <div className="font-bold text-[11px] text-blue-800 mb-1 flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5" /> SMS Gateway Payload:
                </div>
                <p className="italic bg-white/70 p-2 rounded-lg border border-blue-100 font-mono text-[11px]">
                  &ldquo;{selectedNotif.smsPreview}&rdquo;
                </p>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => handleSimulateApiSend('SMS', selectedNotif)}
                    className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 min-h-[36px] rounded text-[11px] font-semibold flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Send className="w-3 h-3" /> DLT SMS टेस्ट
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
