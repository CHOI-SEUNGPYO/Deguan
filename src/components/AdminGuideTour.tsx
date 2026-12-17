import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  Sparkles,
  MousePointerClick,
  Check,
} from 'lucide-react';

interface TourStep {
  target: string;
  title: string;
  description: string;
  tip?: string;
  preferredPosition?: 'bottom' | 'top' | 'left' | 'right';
}

const TOUR_STEPS: TourStep[] = [
  {
    target: '[data-tour="date-nav"]',
    title: '1. 날짜 이동 및 학기·시험 상태 확인',
    description:
      '좌우 화살표나 날짜를 클릭해 원하는 일자로 이동합니다. 학기 기간, 중간·기말고사, 보강주간(요일 대체) 상태가 배지로 자동 표시됩니다.',
    tip: '오늘 버튼으로 언제든 현재 날짜로 바로 돌아올 수 있습니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="new-booking"]',
    title: '2. 새 대관 등록하기',
    description:
      '이 버튼을 눌러 일반 대관(파랑), 수업(초록), 시험(보라)을 등록할 수 있습니다. 단일 일자뿐만 아니라 다중 일자·매주 정기 반복 등록도 지원합니다.',
    tip: '시간표의 빈 칸을 마우스로 드래그해도 해당 시간으로 바로 등록 창이 열립니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="matrix-area"]',
    title: '3. 시간표 매트릭스 (드래그 & 클릭)',
    description:
      '빈 시간대를 마우스로 쓱 드래그하면 대관 등록 창이 바로 열립니다. 이미 등록된 대관 카드를 클릭하면 상세 확인·수정·취소가 가능합니다.',
    tip: '빗금 회색 칸(🔒 학부/대학원)을 클릭하면 정규 수업 위 중복 대관도 등록할 수 있습니다.',
    preferredPosition: 'top',
  },
  {
    target: '[data-tour="conflict-badge"]',
    title: '4. 중복 대관(충돌) 검토 및 확인',
    description:
      '정규 수업이나 기존 대관과 겹치는 일정이 생기면 여기에 알림이 뜹니다. 클릭해서 확인자 이름과 사유를 입력해 승인하면 초록색 [확인됨]으로 바뀝니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="room-manager"]',
    title: '5. 강의실 관리',
    description:
      '강의실을 추가·수정·삭제하고 프로젝터/TV 시설을 설정합니다. 특정 호실을 시간표에서 숨기거나 [대관 불가]로 차단할 수도 있습니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="timetable-manager"]',
    title: '6. 정규 시간표 관리',
    description:
      '학기 정규 수업을 요일별·호실별로 보면서 개별 추가·수정·삭제합니다. 과정 구분(학부/대학원)을 정확히 지정해 두면 시험 기간 자동 숨김과 연동됩니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="academic-schedule"]',
    title: '7. 학사·보강 설정 (학기 기간·시험·요일 대체)',
    description:
      '학기 개강일·종강일과 중간·기말고사 기간(학부 수업 자동 숨김·대학원 유지)을 설정하고, 보강주간에 특정 날짜의 시간표를 다른 요일로 옮길 수 있습니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="activity-log"]',
    title: '8. 작업 로그 (관리 이력)',
    description:
      '대관 등록·수정·취소, 중복 승인, 시간표 변경 등 모든 작업 이력이 담당자·사유·시간과 함께 한 줄씩 기록되어 언제든 검색할 수 있습니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="settings"]',
    title: '9. 통합 설정 (엑셀 업로드·내보내기·백업)',
    description:
      '학교 시간표 엑셀(.xls/.xlsx) 자동 일괄 등록, 대관 관리 대장 엑셀 내보내기, 전체 백업·복원, 비밀번호 변경과 화면 배율 설정을 이곳에서 관리합니다.',
    preferredPosition: 'bottom',
  },
  {
    target: '[data-tour="web-info"]',
    title: '10. 웹 접속 안내 (교수·학생 공유)',
    description:
      '같은 학내 와이파이/LAN에 연결된 교수·학생이 스마트폰이나 PC로 실시간 시간표를 볼 수 있는 웹 주소를 확인하고 복사할 수 있습니다.',
    tip: '창을 X로 닫아도 시계 옆 트레이에서 서버가 계속 실행됩니다. 완전 종료는 트레이 아이콘 우클릭 메뉴를 이용하세요.',
    preferredPosition: 'bottom',
  },
];

interface AdminGuideTourProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const API_BASE = typeof window !== 'undefined' && window.location.port === '5173' ? 'http://localhost:3000' : '';

export const AdminGuideTour: React.FC<AdminGuideTourProps> = ({ isOpen, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });

  const currentStep = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  const measureTarget = useCallback(() => {
    if (!isOpen) return;
    const zoom = parseFloat(getComputedStyle(document.documentElement).zoom || '1') || 1;
    const vw = window.innerWidth / zoom;
    const vh = window.innerHeight / zoom;
    setViewport({ width: vw, height: vh });

    const el = document.querySelector(TOUR_STEPS[stepIndex]?.target);
    if (!el) {
      setRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    const pad = TOUR_STEPS[stepIndex].target === '[data-tour="matrix-area"]' ? 0 : 6;

    // For large matrix area, spotlight the top portion so the tooltip fits comfortably
    const rawHeight = r.height / zoom;
    const clampedHeight =
      TOUR_STEPS[stepIndex].target === '[data-tour="matrix-area"]'
        ? Math.min(rawHeight, Math.max(220, vh * 0.42))
        : rawHeight;

    setRect({
      top: Math.max(4, r.top / zoom - pad),
      left: Math.max(4, r.left / zoom - pad),
      width: Math.min(vw - 8, r.width / zoom + pad * 2),
      height: clampedHeight + pad * 2,
    });
  }, [isOpen, stepIndex]);

  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    measureTarget();
    const timer = setTimeout(measureTarget, 80);
    window.addEventListener('resize', measureTarget);
    window.addEventListener('deguan-font-scale-changed', measureTarget);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('deguan-font-scale-changed', measureTarget);
    };
  }, [isOpen, stepIndex, measureTarget]);

  const handleNext = useCallback(() => {
    if (isLast) {
      onClose();
    } else {
      setStepIndex(prev => prev + 1);
    }
  }, [isLast, onClose]);

  const handlePrev = useCallback(() => {
    if (!isFirst) {
      setStepIndex(prev => prev - 1);
    }
  }, [isFirst]);

  // Keyboard navigation (Escape, ArrowRight, Enter, ArrowLeft)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, handleNext, handlePrev]);

  const handleDownloadManual = () => {
    const link = document.createElement('a');
    link.href = `${API_BASE}/api/manual/download`;
    link.download = '강의실 대관 관리 시스템 사용자 매뉴얼.docx';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Compute tooltip card coordinates so it never clips outside screen
  const cardWidth = 370;
  const cardEstimatedHeight = 235;
  let cardTop = viewport.height / 2 - cardEstimatedHeight / 2;
  let cardLeft = viewport.width / 2 - cardWidth / 2;

  if (rect) {
    const spaceBelow = viewport.height - (rect.top + rect.height);
    const spaceAbove = rect.top;

    if (currentStep.target === '[data-tour="matrix-area"]') {
      // Place cleanly below the highlighted top band of the matrix
      cardTop = Math.min(viewport.height - cardEstimatedHeight - 16, rect.top + rect.height + 16);
      cardLeft = Math.max(16, Math.min(viewport.width - cardWidth - 16, rect.left + rect.width / 2 - cardWidth / 2));
    } else if (spaceBelow >= cardEstimatedHeight + 24 || spaceBelow >= spaceAbove) {
      cardTop = Math.min(viewport.height - cardEstimatedHeight - 16, rect.top + rect.height + 16);
      cardLeft = Math.max(16, Math.min(viewport.width - cardWidth - 16, rect.left + rect.width / 2 - cardWidth / 2));
    } else {
      cardTop = Math.max(16, rect.top - cardEstimatedHeight - 16);
      cardLeft = Math.max(16, Math.min(viewport.width - cardWidth - 16, rect.left + rect.width / 2 - cardWidth / 2));
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[100] pointer-events-auto">
          {/* Transparent click blocker on dim area */}
          <div
            onClick={onClose}
            className="fixed inset-0"
            style={{ backgroundColor: rect ? 'transparent' : 'rgba(15, 23, 42, 0.56)' }}
          />

          {/* Spotlight Cutout Ring */}
          {rect && (
            <motion.div
              key="tour-spotlight"
              initial={false}
              animate={{
                top: rect.top,
                left: rect.left,
                width: rect.width,
                height: rect.height,
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              onClick={handleNext}
              title="클릭하면 다음 단계로 이동합니다"
              className="fixed rounded-2xl cursor-pointer z-[101]"
              style={{
                boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.56), 0 0 0 3px #0071E3, 0 0 24px rgba(0, 113, 227, 0.55)',
              }}
            >
              {/* Subtle pulsing inner border */}
              <div className="w-full h-full rounded-2xl ring-2 ring-white/80 animate-pulse pointer-events-none" />

              {/* Floating click-cue pill */}
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#0071E3] text-white text-[11px] font-bold shadow-lg flex items-center gap-1 whitespace-nowrap pointer-events-none">
                <MousePointerClick className="w-3 h-3" />
                <span>{isLast ? '클릭하여 완료' : '클릭하여 다음으로'}</span>
              </div>
            </motion.div>
          )}

          {/* Floating Coachmark Tooltip Card */}
          <motion.div
            key="tour-card"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{
              opacity: 1,
              scale: 1,
              top: cardTop,
              left: cardLeft,
            }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            style={{ width: `${cardWidth}px` }}
            className="fixed z-[102] bg-white rounded-3xl shadow-2xl border border-black/[0.08] overflow-hidden"
          >
            {/* Card Header */}
            <div className="px-5 pt-4 pb-2.5 flex items-center justify-between gap-2 border-b border-black/[0.05] bg-[#F9F9FB]">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0071E3]/10 text-[#0071E3] text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  <span>관리자 가이드 {stepIndex + 1} / {TOUR_STEPS.length}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={onClose}
                title="가이드 닫기 (ESC)"
                className="apple-pressable p-1 rounded-full text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/5 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Card Body */}
            <div className="px-5 py-4 space-y-2.5">
              <h3 className="text-[15px] font-bold text-[#1D1D1F] tracking-tight">
                {currentStep.title}
              </h3>
              <p className="text-[12.5px] text-[#424245] leading-relaxed">
                {currentStep.description}
              </p>
              {currentStep.tip && (
                <div className="p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-[11.5px] text-[#005bb5] leading-relaxed">
                  <strong>팁:</strong> {currentStep.tip}
                </div>
              )}

              {/* Step Progress Dots */}
              <div className="flex items-center gap-1.5 pt-1">
                {TOUR_STEPS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setStepIndex(idx)}
                    aria-label={`${idx + 1}단계로 이동`}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === stepIndex
                        ? 'w-5 bg-[#0071E3]'
                        : idx < stepIndex
                        ? 'w-1.5 bg-[#0071E3]/40 hover:bg-[#0071E3]/70'
                        : 'w-1.5 bg-black/15 hover:bg-black/30'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Card Footer */}
            <div className="px-5 py-3 bg-[#F9F9FB] border-t border-black/[0.06] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleDownloadManual}
                title="전체 사용자·관리자 워드 매뉴얼 파일 다운로드"
                className="apple-pressable inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-[#0071E3] border border-blue-200/80 text-[11.5px] font-semibold transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>매뉴얼 (.docx)</span>
              </button>

              <div className="flex items-center gap-1.5">
                {!isFirst && (
                  <button
                    type="button"
                    onClick={handlePrev}
                    className="apple-pressable inline-flex items-center gap-0.5 px-3 py-1.5 rounded-xl bg-white hover:bg-black/[0.04] text-[#1D1D1F] border border-black/[0.1] text-[12px] font-semibold transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>이전</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  className="apple-pressable inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-semibold shadow-apple-sm transition-colors"
                >
                  {isLast ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>완료</span>
                    </>
                  ) : (
                    <>
                      <span>다음</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
