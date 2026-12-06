import React from 'react';
import { WifiOff, RefreshCw, AlertTriangle, CheckCircle2, Cloud } from 'lucide-react';
import { useOnlineStatus } from './useOnlineStatus';
import { tx, type AppLanguage } from '../utils/i18n';

interface OfflineBannerProps {
  language?: AppLanguage;
  role?: string;
  pendingCount?: number;
  conflictCount?: number;
  isSyncing?: boolean;
  lastSyncedAt?: string | null;
  onSyncNow?: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  language = 'en',
  role,
  pendingCount = 0,
  conflictCount = 0,
  isSyncing = false,
  lastSyncedAt,
  onSyncNow,
}) => {
  const isOnline = useOnlineStatus();
  const isOfflineOrderRole = role === 'SALESMAN' || role === 'RETAILER';

  // Non-offline roles only see banner when internet drops
  if (isOnline && (!isOfflineOrderRole || (pendingCount === 0 && conflictCount === 0))) {
    return null;
  }

  if (!isOnline) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="bg-amber-600 text-white px-3 py-2 text-xs font-semibold flex flex-wrap items-center justify-center gap-2.5 text-center shadow-sm"
      >
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>
          {role === 'RETAILER'
            ? tx(
                language,
                'Offline Mode: You can create offline draft orders and browse synced catalogue. Offline orders are NOT received by Monika Industries until synced online.',
                'ऑफलाइन मोड: आप ऑफलाइन ड्राफ्ट ऑर्डर बना सकते हैं और सिंक किया कैटलॉग देख सकते हैं। इंटरनेट पर सिंक होने तक आपका ऑफलाइन ऑर्डर Monika Industries को प्राप्त नहीं होगा।'
              )
            : role === 'SALESMAN'
            ? tx(
                language,
                'Offline Mode: You can create field orders offline using synced shops & rates. Pending orders will sync automatically when online.',
                'ऑफलाइन मोड: आप सिंक की गई दुकानों व दरों से ऑफलाइन ऑर्डर बना सकते हैं। इंटरनेट आने पर लंबित ऑर्डर स्वतः सिंक हो जाएंगे।'
              )
            : tx(
                language,
                'Offline Mode: Internet connection unavailable. Live actions require network connectivity.',
                'ऑफलाइन मोड: इंटरनेट कनेक्शन उपलब्ध नहीं है। लाइव कार्य नेटवर्क आने पर ही सेव होंगे।'
              )}
        </span>
        {pendingCount > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-black/25 font-bold text-[11px]">
            {tx(language, `Pending Sync: ${pendingCount}`, `सिंक लंबित: ${pendingCount}`)}
          </span>
        )}
      </div>
    );
  }

  // Online but has pending or conflicting offline orders
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        conflictCount > 0 ? 'bg-rose-600' : 'bg-[#142B3B]'
      } text-white px-3 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 border-b border-white/10`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {conflictCount > 0 ? (
          <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
        ) : pendingCount > 0 ? (
          <Cloud className="w-4 h-4 text-[#13A89E] shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
        <span className="truncate">
          {conflictCount > 0
            ? tx(
                language,
                `${conflictCount} offline order(s) need your review (price or product availability changed).`,
                `${conflictCount} ऑफलाइन ऑर्डर की समीक्षा आवश्यक है (दर या उत्पाद स्थिति बदल गई है)।`
              )
            : tx(
                language,
                `${pendingCount} offline order(s) waiting to sync with Monika Industries server.`,
                `${pendingCount} ऑफलाइन ऑर्डर Monika Industries सर्वर से सिंक होने के लिए प्रतीक्षारत हैं।`
              )}
        </span>
        {lastSyncedAt && (
          <span className="hidden md:inline text-[11px] text-white/75">
            · {tx(language, 'Last sync', 'अंतिम सिंक')}: {new Date(lastSyncedAt).toLocaleTimeString()}
          </span>
        )}
      </div>
      {onSyncNow && (
        <button
          type="button"
          onClick={onSyncNow}
          disabled={isSyncing}
          className="min-h-[36px] px-3 py-1 rounded-lg bg-[#13A89E] hover:bg-[#0F8C83] disabled:opacity-60 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? tx(language, 'Syncing...', 'सिंक हो रहा है...') : tx(language, 'Sync Now', 'अभी सिंक करें')}</span>
        </button>
      )}
    </div>
  );
};
