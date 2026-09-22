export const FONT_SCALE_STORAGE_KEY = 'deguan_font_scale';
export const DEFAULT_FONT_SCALE = 0.95;

export interface FontScalePreset {
  label: string;
  shortLabel: string;
  value: number;
}

export const FONT_SCALE_PRESETS: FontScalePreset[] = [
  { label: '작게 (80%)', shortLabel: '80%', value: 0.80 },
  { label: '보통 (90%)', shortLabel: '90%', value: 0.90 },
  { label: '크게 (100% · 표준)', shortLabel: '100%', value: 1.00 },
  { label: '더 크게 (110%)', shortLabel: '110%', value: 1.10 },
  { label: '아주 크게 (120%)', shortLabel: '120%', value: 1.20 },
];

export const MIN_FONT_SCALE = 0.75;
export const MAX_FONT_SCALE = 1.30;
export const FONT_SCALE_STEP = 0.05;

/**
 * Retrieve saved font scale from localStorage, defaulting to 0.95 (95%)
 */
export function getSavedFontScale(): number {
  if (typeof window === 'undefined') return DEFAULT_FONT_SCALE;
  try {
    const saved = localStorage.getItem(FONT_SCALE_STORAGE_KEY);
    if (saved) {
      const val = parseFloat(saved);
      if (!isNaN(val) && val >= MIN_FONT_SCALE && val <= MAX_FONT_SCALE) {
        return Math.round(val * 100) / 100;
      }
    }
  } catch (e) {
    console.error('Failed to read font scale from localStorage:', e);
  }
  return DEFAULT_FONT_SCALE;
}

/**
 * Apply font scale dynamically to documentElement style & zoom, persisting in localStorage
 */
export function applyFontScale(scale: number): number {
  const clamped = Math.round(Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, scale)) * 100) / 100;
  if (typeof document !== 'undefined') {
    document.documentElement.style.setProperty('--app-zoom', String(clamped));
    // Explicitly set zoom on documentElement style for seamless Chromium and WebKit rendering
    (document.documentElement.style as any).zoom = String(clamped);
  }
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(FONT_SCALE_STORAGE_KEY, String(clamped));
    } catch (e) {}
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('deguan-font-scale-changed', { detail: clamped }));
  }
  return clamped;
}
