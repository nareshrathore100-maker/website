import React, { useEffect, useState } from 'react';
import { Bell, Pin, FileText, Download, RefreshCw, CheckCircle2, Lock } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { RetailerAnnouncementFeed } from '../../types';
import { tx } from '../../utils/i18n';

export const RetailerUpdatesFeedCard: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { language, fetchRetailerAnnouncements, markRetailerAnnouncementRead } = useApp();
  const [feed, setFeed] = useState<RetailerAnnouncementFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const loadFeed = async () => {
    setLoading(true);
    const data = await fetchRetailerAnnouncements();
    setFeed(data);
    setLoading(false);
    if (data && data.group.unreadCount > 0) {
      const unreadIds = data.messages.filter((m) => !m.isReadByViewer).map((m) => m.id);
      if (unreadIds.length > 0) {
        await markRetailerAnnouncementRead(unreadIds);
      }
    }
  };

  useEffect(() => {
    void loadFeed();
  }, []);

  const downloadAttachment = async (attId: string, fileName: string, urlPath?: string) => {
    try {
      const token = localStorage.getItem('vyapar_token');
      const targetUrl = urlPath || `/api/retailer-announcements/attachments/${encodeURIComponent(attId)}`;
      const resp = await fetch(targetUrl, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        credentials: 'include',
      });
      if (!resp.ok) return;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // ignore offline
    }
  };

  const visibleMessages = (feed?.messages || []).filter(
    (m) => categoryFilter === 'ALL' || m.messageType === categoryFilter
  );

  return (
    <div className="space-y-4 text-xs">
      <div className="mi-card p-4 sm:p-5 space-y-3 border-l-4 border-l-[#13A89E]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Bell className="w-5 h-5 text-[#13A89E]" />
              <h2 className="text-base font-extrabold text-[var(--erp-text)]">
                {feed?.group?.name || 'Monika Industries – Retailer Updates'}
              </h2>
              <span className="px-2 py-0.5 rounded bg-[#13A89E]/15 text-[#0F8C84] dark:text-[#7EE6DE] text-[10px] font-bold inline-flex items-center gap-1">
                <Lock className="w-3 h-3" />
                {tx(language, 'Official Read-Only Channel', 'आधिकारिक सूचना चैनल (केवल पढ़ने हेतु)')}
              </span>
            </div>
            <p className="text-[var(--erp-muted)] mt-1">
              {feed?.group?.description ||
                tx(
                  language,
                  'Official announcements, schemes, price lists & catalogue updates from Monika Industries. Shopkeeper details remain private.',
                  'Monika Industries की आधिकारिक सूचनाएं, स्कीम्स व कैटलॉग अपडेट। अन्य दुकानदारों की जानकारी पूर्णतः गोपनीय रहती है।'
                )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadFeed()}
            className="mi-btn-outline min-h-[44px] px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{tx(language, 'Refresh', 'रिफ्रेश')}</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {(
            [
              { key: 'ALL', en: 'All Updates', hi: 'सभी अपडेट' },
              { key: 'NOTICE', en: 'Notices', hi: 'सूचनाएं' },
              { key: 'SCHEME_OFFER', en: 'Schemes', hi: 'स्कीम' },
              { key: 'CATALOGUE_UPDATE', en: 'Catalogues', hi: 'कैटलॉग' },
              { key: 'GENERAL', en: 'General', hi: 'सामान्य' },
            ] as const
          ).map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setCategoryFilter(cat.key)}
              className={`min-h-[40px] px-3 py-1 rounded-xl font-bold border cursor-pointer ${
                categoryFilter === cat.key
                  ? 'bg-[#13A89E] text-white border-[#13A89E]'
                  : 'bg-[var(--erp-surface-2)] text-[var(--erp-text)] border-[var(--erp-border)]'
              }`}
            >
              {tx(language, cat.en, cat.hi)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="mi-card p-8 text-center text-[var(--erp-muted)]">
          {tx(language, 'Loading official updates...', 'आधिकारिक सूचनाएं लोड हो रही हैं...')}
        </div>
      ) : visibleMessages.length === 0 ? (
        <div className="mi-card p-8 text-center text-[var(--erp-muted)]">
          {tx(language, 'No official updates published yet.', 'अभी कोई आधिकारिक सूचना प्रकाशित नहीं की गई है।')}
        </div>
      ) : (
        <div className="space-y-3">
          {visibleMessages.map((msg) => (
            <div
              key={msg.id}
              className={`mi-card p-4 space-y-2.5 ${
                msg.isPinned ? 'border-[#E5B86B] bg-[#E5B86B]/5' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#142B3B] text-white dark:bg-[#13A89E]/25 dark:text-[#7EE6DE] font-bold text-[10px]">
                    {msg.messageType.replace(/_/g, ' ')}
                  </span>
                  {msg.isPinned && (
                    <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 font-bold text-[10px] inline-flex items-center gap-1">
                      <Pin className="w-3 h-3" /> {tx(language, 'Pinned', 'पिन किया गया')}
                    </span>
                  )}
                  <span className="font-bold text-[var(--erp-text)]">{msg.senderName}</span>
                </div>
                <div className="flex items-center gap-2 text-[11px] text-[var(--erp-muted)]">
                  <span>{new Date(msg.createdAt).toLocaleString('en-IN')}</span>
                  {msg.isReadByViewer && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                </div>
              </div>

              {msg.title && (
                <h3 className="text-sm font-black text-[var(--erp-text)]">{msg.title}</h3>
              )}
              <p className="text-sm text-[var(--erp-text)] whitespace-pre-line leading-relaxed">
                {msg.body}
              </p>

              {msg.attachment && (
                <div className="p-2.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-5 h-5 text-[#13A89E] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-bold text-[var(--erp-text)] truncate">{msg.attachment.name}</p>
                      <p className="text-[10px] text-[var(--erp-muted)]">
                        {msg.attachment.kind} · {Math.max(1, Math.round((msg.attachment.sizeBytes || 0) / 1024))} KB
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void downloadAttachment(msg.attachment!.id, msg.attachment!.name, msg.attachment!.url)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#13A89E] hover:bg-[#0F8C83] text-white font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{tx(language, 'Open', 'खोलें')}</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
