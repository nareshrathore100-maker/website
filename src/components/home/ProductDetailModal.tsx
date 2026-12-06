import React from 'react';
import { X, ShieldCheck, Package, ShoppingBag, ArrowRight, Building2, Tag } from 'lucide-react';
import { Product } from '../../types';
import { SafeImage } from '../common/SafeImage';

interface ProductDetailModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenLogin: () => void;
  isHindi: boolean;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  isOpen,
  onClose,
  onOpenLogin,
  isHindi,
}) => {
  if (!isOpen || !product) return null;

  const isUnavailable = product.availability && product.availability !== 'AVAILABLE';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#091120]/75 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl bg-[var(--erp-surface)] rounded-2xl shadow-2xl border border-[var(--erp-border)] overflow-hidden mi-animate-in"
      >
        {/* Top Bar */}
        <div className="bg-[#0B1528] px-6 py-4 text-[#FAF8F4] flex items-center justify-between border-b border-[#C8A258]/20">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icon.svg"
              alt="Monika Industries"
              className="w-8 h-8 rounded-lg border border-[#C8A258]/35 bg-[#0B1528] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#C8A258]">
                <Building2 className="w-3 h-3 shrink-0" />
                <span className="truncate">{product.company || 'Monika Industries'}</span>
              </div>
              <p className="text-xs text-[#9FB0CC] truncate">
                {product.category?.replace(/_/g, ' ')}
                {product.productCode ? ` · ${product.productCode}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="w-8 h-8 rounded-lg text-[#9FB0CC] hover:text-white hover:bg-white/10 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Split Editorial Content */}
        <div className="p-6 max-h-[82vh] overflow-y-auto grid grid-cols-1 sm:grid-cols-12 gap-6 items-start">
          {/* Product Photograph Frame */}
          <div className="sm:col-span-5">
            <div className="aspect-square w-full rounded-xl overflow-hidden bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
              <SafeImage
                src={product.imageUrl}
                alt={product.name}
                company={product.company}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          {/* Product Specification & Retailer CTA */}
          <div className="sm:col-span-7 space-y-5">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--erp-gold)]">
                <Tag className="w-3 h-3" />
                <span>{product.brand || product.company || 'Monika Industries'}</span>
              </div>
              <h3 className="font-editorial text-2xl font-semibold text-[var(--erp-text)] leading-snug">
                {product.name}
              </h3>
              {product.hindiName && (
                <p className="text-sm text-[var(--erp-muted)]">{product.hindiName}</p>
              )}
              {product.description && (
                <p className="text-xs text-[var(--erp-muted)] leading-relaxed pt-1">
                  {product.description}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--erp-muted)] mb-1">
                  <Package className="w-3.5 h-3.5 text-[var(--erp-gold)]" />
                  <span className="font-semibold">{isHindi ? 'कार्टन पैकिंग' : 'Carton Packing'}</span>
                </div>
                <p className="text-sm font-bold text-[var(--erp-text)] font-mono tabular-nums">
                  1 Carton = {product.casePack} {product.unit}
                </p>
                {product.packingDetails && (
                  <p className="text-[11px] text-[var(--erp-muted)] mt-0.5">{product.packingDetails}</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--erp-surface-2)] border border-[var(--erp-border)]">
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--erp-muted)] mb-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[var(--erp-teal)]" />
                  <span className="font-semibold">{isHindi ? 'ऑर्डर स्थिति' : 'Order Status'}</span>
                </div>
                <p
                  className={`text-sm font-bold ${
                    isUnavailable ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--erp-teal)]'
                  }`}
                >
                  {isUnavailable
                    ? isHindi
                      ? 'अस्थायी अनुपलब्ध'
                      : 'Unavailable'
                    : isHindi
                    ? 'ऑर्डर हेतु खुला'
                    : 'Available to Order'}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[#0B1528] text-[#FAF8F4] border border-[#C8A258]/25 space-y-3">
              <p className="text-xs text-[#C7D2E2] leading-relaxed">
                {isHindi
                  ? 'अधिकृत व्यापार दरें देखने, कार्टन या लूज़ पीस में ऑर्डर बुक करने व डिलीवरी ट्रैक करने के लिए अपने दुकानदार पोर्टल में लॉगिन करें।'
                  : 'Sign in to your authorized Retailer Portal to view trade pricing, place Carton or Loose Piece orders, and track dispatches.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLogin();
                }}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0D7A6F] hover:bg-[#129486] text-white font-semibold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{isHindi ? 'ऑर्डर हेतु पार्टनर लॉगिन करें' : 'Login to Place Order'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
