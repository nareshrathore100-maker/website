import React, { useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src?: string;
  alt: string;
  company?: string;
  className?: string;
  fallbackText?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  company,
  className = 'w-full h-full object-cover',
  fallbackText,
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || failed) {
    const label = (fallbackText || company || alt || 'MI').trim();
    const initials = label
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('');

    return (
      <div
        className={`flex flex-col items-center justify-center bg-[var(--erp-surface-2)] text-[var(--erp-muted)] border border-[var(--erp-border)] select-none ${className}`}
        aria-label={alt}
      >
        <Package className="w-5 h-5 opacity-60 mb-0.5 shrink-0" />
        <span className="text-[10px] font-bold tracking-wider uppercase text-[var(--erp-text)]">
          {initials || 'MI'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-80'}`}
      loading="lazy"
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  );
};
