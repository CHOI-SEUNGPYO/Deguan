import React, { useState, useEffect, useRef } from 'react';
import { ZoomIn, ZoomOut, Check, RotateCcw } from 'lucide-react';
import {
  getSavedFontScale,
  applyFontScale,
  FONT_SCALE_PRESETS,
  MIN_FONT_SCALE,
  MAX_FONT_SCALE,
  FONT_SCALE_STEP,
  DEFAULT_FONT_SCALE,
} from '../utils/fontScale';

interface FontSizeControlProps {
  className?: string;
  variant?: 'compact' | 'full';
}

export const FontSizeControl: React.FC<FontSizeControlProps> = ({
  className = '',
  variant = 'compact',
}) => {
  const [scale, setScale] = useState<number>(getSavedFontScale);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScaleChanged = (e: Event) => {
      const customEvent = e as CustomEvent<number>;
      if (customEvent.detail) {
        setScale(customEvent.detail);
      }
    };
    window.addEventListener('deguan-font-scale-changed', handleScaleChanged);
    return () => window.removeEventListener('deguan-font-scale-changed', handleScaleChanged);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen]);

  const handleZoomOut = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = Math.max(MIN_FONT_SCALE, Math.round((scale - FONT_SCALE_STEP) * 100) / 100);
    applyFontScale(next);
  };

  const handleZoomIn = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = Math.min(MAX_FONT_SCALE, Math.round((scale + FONT_SCALE_STEP) * 100) / 100);
    applyFontScale(next);
  };

  const handleSelectPreset = (val: number) => {
    applyFontScale(val);
    setIsMenuOpen(false);
  };

  const handleReset = (e: React.MouseEvent) => {
    e.stopPropagation();
    applyFontScale(DEFAULT_FONT_SCALE);
    setIsMenuOpen(false);
  };

  const percentage = Math.round(scale * 100);

  return (
    <div ref={menuRef} className={`relative inline-flex items-center ${className}`}>
      {/* Button Group */}
      <div className="inline-flex items-center bg-black/[0.04] hover:bg-black/[0.06] rounded-xl p-0.5 border border-black/[0.08] transition-all text-[#1D1D1F] select-none shadow-apple-sm">
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={scale <= MIN_FONT_SCALE}
          title="글씨 및 화면 축소 (5% 축소)"
          className="apple-pressable p-1 px-1.5 rounded-lg text-[11px] font-bold text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-white/80 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <span className="flex items-center gap-0.5">
            <ZoomOut className="w-3 h-3" />
            <span>A-</span>
          </span>
        </button>

        <button
          type="button"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          title="글씨 및 화면 크기 프리셋 선택"
          className="apple-pressable px-2 py-0.5 rounded-lg text-[11.5px] font-semibold text-[#1D1D1F] hover:bg-white/90 transition-colors flex items-center gap-1"
        >
          <span>{percentage}%</span>
          <span className="text-[9px] text-[#86868B]">▼</span>
        </button>

        <button
          type="button"
          onClick={handleZoomIn}
          disabled={scale >= MAX_FONT_SCALE}
          title="글씨 및 화면 확대 (5% 확대)"
          className="apple-pressable p-1 px-1.5 rounded-lg text-[11px] font-bold text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-white/80 disabled:opacity-30 disabled:pointer-events-none transition-colors"
        >
          <span className="flex items-center gap-0.5">
            <span>A+</span>
            <ZoomIn className="w-3 h-3" />
          </span>
        </button>
      </div>

      {/* Preset Popup Dropdown */}
      {isMenuOpen && (
        <div className="absolute top-[calc(100%+6px)] right-0 z-50 w-44 p-1.5 rounded-2xl bg-white/95 backdrop-blur-xl shadow-[0_12px_36px_rgba(0,0,0,0.18)] border border-black/10 text-left animate-in fade-in zoom-in-95 duration-100">
          <div className="px-2.5 py-1 text-[10.5px] font-semibold text-[#86868B] border-b border-black/[0.04] mb-1 flex items-center justify-between">
            <span>글씨 및 화면 배율</span>
            <span>{percentage}%</span>
          </div>

          <div className="space-y-0.5">
            {FONT_SCALE_PRESETS.map(preset => {
              const isSelected = Math.abs(preset.value - scale) < 0.02;
              return (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handleSelectPreset(preset.value)}
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[12px] font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#0071E3] text-white font-semibold shadow-apple-sm'
                      : 'text-[#1D1D1F] hover:bg-black/[0.05]'
                  }`}
                >
                  <span>{preset.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </button>
              );
            })}
          </div>

          <div className="pt-1 mt-1 border-t border-black/[0.04]">
            <button
              type="button"
              onClick={handleReset}
              className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11.5px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.04] transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>기본 크기로 복원 (95%)</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
