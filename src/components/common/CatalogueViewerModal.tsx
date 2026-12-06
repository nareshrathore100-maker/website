import React, { useEffect, useState, useMemo } from 'react';
import { BookOpen, Download, ZoomIn, ZoomOut, RotateCcw, ChevronLeft, ChevronRight, X, WifiOff, FileText } from 'lucide-react';
import type { CataloguePdfItem } from '../../types';
import { getCachedCatalogue } from '../../pwa/offlineDb';
import { tx, type AppLanguage } from '../../utils/i18n';
import { SafeImage } from './SafeImage';

interface CatalogueViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  catalogues: CataloguePdfItem[];
  initialCatalogueId?: string;
  language: AppLanguage;
}

export const CatalogueViewerModal: React.FC<CatalogueViewerModalProps> = ({
  isOpen,
  onClose,
  catalogues,
  initialCatalogueId,
  language,
}) => {
  const visibleCatalogues = useMemo(
    () => catalogues.filter((c) => !c.isArchived && c.isActive),
    [catalogues]
  );

  const [selectedId, setSelectedId] = useState<string>('');
  const [zoom, setZoom] = useState<number>(100);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingPdf, setLoadingPdf] = useState<boolean>(false);
  const [offlineUsed, setOfflineUsed] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const preferred =
      (initialCatalogueId && visibleCatalogues.find((c) => c.id === initialCatalogueId)?.id) ||
      visibleCatalogues[0]?.id ||
      '';
    setSelectedId(preferred);
    setPageNumber(1);
    setZoom(100);
  }, [isOpen, initialCatalogueId, visibleCatalogues]);

  const activeCatalogue = useMemo(
    () => visibleCatalogues.find((c) => c.id === selectedId) || visibleCatalogues[0],
    [visibleCatalogues, selectedId]
  );

  useEffect(() => {
    if (!isOpen || !activeCatalogue) return;
    let revoked = false;
    let createdUrl: string | null = null;

    const loadPdf = async () => {
      setLoadingPdf(true);
      setLoadError(null);
      setOfflineUsed(false);

      // Try IndexedDB offline cache first if offline, or fallback if network fails
      const tryOfflineFallback = async (): Promise<boolean> => {
        const cached = await getCachedCatalogue(activeCatalogue.id);
        if (cached && cached.buffer) {
          const blob = new Blob([cached.buffer], { type: cached.mimeType || 'application/pdf' });
          createdUrl = URL.createObjectURL(blob);
          if (!revoked) {
            setBlobUrl(createdUrl);
            setOfflineUsed(true);
          }
          return true;
        }
        return false;
      };

      if (!navigator.onLine) {
        const ok = await tryOfflineFallback();
        if (!ok && !revoked) {
          setBlobUrl(null);
          setLoadError(
            tx(
              language,
              'This catalogue is not cached offline yet. Sync offline data once while online.',
              'यह कैटलॉग अभी ऑफलाइन सेव नहीं है। ऑनलाइन होने पर एक बार ऑफलाइन डेटा सिंक करें।'
            )
          );
        }
        if (!revoked) setLoadingPdf(false);
        return;
      }

      try {
        const token = localStorage.getItem('vyapar_token');
        const resp = await fetch(`/api/catalogues/${encodeURIComponent(activeCatalogue.id)}/file?preview=1`, {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: 'include',
        });
        if (!resp.ok) throw new Error('Failed to load catalogue PDF');
        const buffer = await resp.arrayBuffer();
        const blob = new Blob([buffer], { type: resp.headers.get('content-type') || 'application/pdf' });
        createdUrl = URL.createObjectURL(blob);
        if (!revoked) {
          setBlobUrl(createdUrl);
        }
      } catch {
        const ok = await tryOfflineFallback();
        if (!ok && !revoked) {
          setBlobUrl(null);
          setLoadError(
            tx(language, 'Unable to load catalogue PDF right now.', 'अभी कैटलॉग PDF लोड नहीं हो सका।')
          );
        }
      } finally {
        if (!revoked) setLoadingPdf(false);
      }
    };

    void loadPdf();

    return () => {
      revoked = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [isOpen, activeCatalogue?.id, activeCatalogue?.updatedAt, language]);

  if (!isOpen) return null;

  const viewerSrc = blobUrl ? `${blobUrl}#page=${pageNumber}&zoom=${zoom}` : '';

  const handleDownload = () => {
    if (!activeCatalogue) return;
    if (blobUrl) {
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = activeCatalogue.fileName || `${activeCatalogue.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    if (navigator.onLine) {
      window.location.href = `/api/catalogues/${encodeURIComponent(activeCatalogue.id)}/file`;
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0B1622]/75 backdrop-blur-xs p-2 sm:p-4">
      <div className="w-full max-w-5xl h-[92vh] rounded-2xl bg-[var(--erp-surface)] text-[var(--erp-text)] border border-[var(--erp-border)] shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="bg-[#142B3B] text-white px-4 py-3 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#13A89E]/20 border border-[#13A89E]/40 flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5 text-[#13A89E]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold truncate">
                  {activeCatalogue?.title || tx(language, 'Product Catalogue', 'प्रोडक्ट कैटलॉग')}
                </h2>
                {activeCatalogue?.versionNumber && (
                  <span className="px-2 py-0.5 rounded bg-[#E5B86B]/20 text-[#E5B86B] text-[10px] font-bold shrink-0">
                    v{activeCatalogue.versionNumber}
                  </span>
                )}
                {offlineUsed && (
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold inline-flex items-center gap-1 shrink-0">
                    <WifiOff className="w-3 h-3" /> {tx(language, 'Offline Copy', 'ऑफलाइन कॉपी')}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#9EB3C0] truncate">
                {activeCatalogue?.description ||
                  tx(language, 'Monika Industries Official Product Catalogue', 'Monika Industries आधिकारिक प्रोडक्ट कैटलॉग')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
            aria-label={tx(language, 'Close', 'बंद करें')}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Catalogue Switcher + Mobile Toolbar */}
        <div className="px-3 sm:px-4 py-2.5 border-b border-[var(--erp-border)] bg-[var(--erp-surface-2)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          {visibleCatalogues.length > 1 ? (
            <div className="flex items-center gap-1.5 overflow-x-auto max-w-full pb-0.5">
              {visibleCatalogues.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(c.id);
                    setPageNumber(1);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-2 border cursor-pointer shrink-0 transition ${
                    activeCatalogue?.id === c.id
                      ? 'bg-[#13A89E] text-white border-[#13A89E]'
                      : 'bg-[var(--erp-surface)] text-[var(--erp-text)] border-[var(--erp-border)] hover:border-[#13A89E]'
                  }`}
                >
                  {c.coverImageUrl && (
                    <SafeImage src={c.coverImageUrl} alt={c.title} fallbackText="PDF" className="w-5 h-5 rounded object-cover" />
                  )}
                  <span className="truncate max-w-[160px]">{c.title}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-xs font-semibold text-[var(--erp-muted)] flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-[#13A89E]" />
              <span>{activeCatalogue?.fileName || 'catalogue.pdf'}</span>
              {activeCatalogue?.fileSizeKb ? <span>· {activeCatalogue.fileSizeKb} KB</span> : null}
            </div>
          )}

          {/* Controls: Page Navigation, Zoom, Download */}
          <div className="flex flex-wrap items-center gap-1.5 ml-auto">
            <div className="flex items-center rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden">
              <button
                type="button"
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                className="min-h-[40px] px-2.5 hover:bg-[var(--erp-surface-2)] text-[var(--erp-text)] cursor-pointer"
                title={tx(language, 'Previous Page', 'पिछला पृष्ठ')}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-mono font-bold text-[var(--erp-text)]">
                {tx(language, 'Pg', 'पृष्ठ')} {pageNumber}
              </span>
              <button
                type="button"
                onClick={() => setPageNumber((p) => p + 1)}
                className="min-h-[40px] px-2.5 hover:bg-[var(--erp-surface-2)] text-[var(--erp-text)] cursor-pointer"
                title={tx(language, 'Next Page', 'अगला पृष्ठ')}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center rounded-xl border border-[var(--erp-border)] bg-[var(--erp-surface)] overflow-hidden">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(75, z - 25))}
                className="min-h-[40px] px-2.5 hover:bg-[var(--erp-surface-2)] text-[var(--erp-text)] cursor-pointer"
                title={tx(language, 'Zoom Out', 'छोटा करें')}
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom(100)}
                className="min-h-[40px] px-2 text-xs font-mono font-bold text-[var(--erp-text)] hover:bg-[var(--erp-surface-2)] cursor-pointer flex items-center gap-1"
                title={tx(language, 'Reset Zoom', 'ज़ूम रीसेट करें')}
              >
                {zoom}% <RotateCcw className="w-3 h-3 text-[var(--erp-muted)]" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(200, z + 25))}
                className="min-h-[40px] px-2.5 hover:bg-[var(--erp-surface-2)] text-[var(--erp-text)] cursor-pointer"
                title={tx(language, 'Zoom In', 'बड़ा करें')}
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              disabled={!activeCatalogue || (!blobUrl && !navigator.onLine)}
              className="min-h-[40px] px-3.5 rounded-xl bg-[#13A89E] hover:bg-[#0F8C83] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{tx(language, 'Download PDF', 'PDF डाउनलोड करें')}</span>
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="flex-1 bg-[var(--erp-bg)] relative overflow-auto flex items-center justify-center p-2 sm:p-3">
          {visibleCatalogues.length === 0 ? (
            <div className="text-center max-w-md p-6">
              <BookOpen className="w-12 h-12 mx-auto text-[var(--erp-muted)] mb-3" />
              <p className="text-sm font-bold text-[var(--erp-text)]">
                {tx(language, 'No Published Catalogue Available', 'कोई प्रकाशित कैटलॉग उपलब्ध नहीं है')}
              </p>
              <p className="text-xs text-[var(--erp-muted)] mt-1">
                {tx(
                  language,
                  'Monika Industries Admin or Designer will publish the updated product catalogue shortly.',
                  'Monika Industries एडमिन या डिज़ाइनर जल्द ही नया प्रोडक्ट कैटलॉग प्रकाशित करेंगे।'
                )}
              </p>
            </div>
          ) : loadingPdf ? (
            <div className="text-center p-6">
              <div className="w-9 h-9 rounded-full border-3 border-[var(--erp-border)] border-t-[#13A89E] animate-spin mx-auto mb-3" />
              <p className="text-xs font-semibold text-[var(--erp-muted)]">
                {tx(language, 'Loading catalogue...', 'कैटलॉग लोड हो रहा है...')}
              </p>
            </div>
          ) : loadError ? (
            <div className="text-center max-w-md p-6 rounded-2xl bg-[var(--erp-surface)] border border-[var(--erp-border)]">
              <WifiOff className="w-10 h-10 mx-auto text-amber-500 mb-2" />
              <p className="text-sm font-bold text-[var(--erp-text)]">{loadError}</p>
            </div>
          ) : (
            <div className="w-full h-full flex flex-col">
              <iframe
                key={`${activeCatalogue?.id}-${pageNumber}-${zoom}`}
                src={viewerSrc}
                title={activeCatalogue?.title || 'Catalogue PDF'}
                className="w-full flex-1 rounded-xl border border-[var(--erp-border)] bg-white min-h-[420px]"
              />
              <div className="sm:hidden mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--erp-muted)] px-1">
                <span>
                  {tx(
                    language,
                    'If mobile browser blocks inline preview, tap Download PDF above.',
                    'यदि मोबाइल ब्राउज़र में प्रीव्यू न खुले, तो ऊपर "PDF डाउनलोड करें" दबाएं।'
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
