function normalizeHex(hex?: string, fallback = '#142B3B'): string {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean;
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const [, r, g, b] = clean;
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

function hexLuminance(hex: string): number {
  const clean = normalizeHex(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = hexLuminance(hex1);
  const l2 = hexLuminance(hex2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return (bright + 0.05) / (dark + 0.05);
}

export function getAccessiblePopupColors(opts?: {
  bgColor?: string;
  textColor?: string;
  accentColor?: string;
}): {
  bg: string;
  text: string;
  mutedText: string;
  accentBg: string;
  accentText: string;
  badgeText: string;
  closeBtnClass: string;
} {
  const bg = normalizeHex(opts?.bgColor, '#142B3B');
  const bgLum = hexLuminance(bg);
  const preferredText = normalizeHex(opts?.textColor, bgLum > 0.45 ? '#0F172A' : '#FFFFFF');
  const ratio = contrastRatio(bg, preferredText);
  const text = ratio >= 4.5 ? preferredText : bgLum > 0.45 ? '#0F172A' : '#FFFFFF';
  const mutedText = bgLum > 0.45 ? '#334155' : '#CBD5E1';

  const accentBg = normalizeHex(opts?.accentColor, '#E5B86B');
  const accentLum = hexLuminance(accentBg);
  const accentText = accentLum > 0.45 ? '#0F172A' : '#FFFFFF';
  const badgeText = contrastRatio(bg, accentBg) >= 3.2 ? accentBg : text;
  const closeBtnClass =
    bgLum > 0.45
      ? 'bg-slate-900/10 hover:bg-slate-900/20 text-slate-900'
      : 'bg-white/15 hover:bg-white/25 text-white';

  return { bg, text, mutedText, accentBg, accentText, badgeText, closeBtnClass };
}
