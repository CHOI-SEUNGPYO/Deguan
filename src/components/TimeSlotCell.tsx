import React, { useState, useRef, useCallback } from 'react';
import { Lock, User, Clock, AlertTriangle, Plus, Check } from 'lucide-react';
import { MatrixCellData, Reservation } from '../types/reservation';
import { CourseTooltip } from './CourseTooltip';
import { ReservationTooltip } from './ReservationTooltip';

/**
 * Resolves CSS badge classes for regular class programs (Undergraduate vs Graduate)
 */
function getProgramTypeBadgeClass(programType?: string): string {
  if (programType === '대학원') {
    return 'text-purple-900 bg-purple-100 border border-purple-200/90';
  }
  if (programType === '학부') {
    return 'text-[#0071E3] bg-blue-100/90 border border-blue-200/90';
  }
  return 'text-[#6E6E73] bg-black/[0.08] border border-black/10';
}

/**
 * Resolves CSS background, border, and shadow classes for booked reservation cards
 */
function getReservationBackgroundClass(
  isExam?: boolean,
  isClassReservation?: boolean,
  isConflict?: boolean,
  isAcknowledged?: boolean
): string {
  const hasActiveConflict = Boolean(isConflict && !isAcknowledged);

  if (isExam) {
    return hasActiveConflict
      ? 'bg-gradient-to-br from-[#6D28D9] via-[#5B21B6] to-[#403b2b] border border-purple-300 shadow-purple-500/30'
      : 'bg-gradient-to-br from-[#7C3AED] via-[#6D28D9] to-[#5B21B6] border border-purple-400/40 shadow-purple-500/25';
  }

  if (isClassReservation) {
    return hasActiveConflict
      ? 'bg-gradient-to-br from-[#059669] via-[#047857] to-[#403b2b] border border-emerald-300 shadow-emerald-500/30'
      : 'bg-gradient-to-br from-[#059669] via-[#047857] to-[#065f46] border border-emerald-400/40 shadow-emerald-500/25';
  }

  if (hasActiveConflict) {
    return 'bg-gradient-to-br from-[#0060c2] via-[#0052a3] to-[#403b2b] border border-amber-400/40 shadow-amber-500/20';
  }

  return 'bg-gradient-to-br from-[#0071E3] to-[#005bb5] border border-blue-400/30 shadow-blue-500/25';
}

interface TimeSlotCellProps {
  cell: MatrixCellData;
  onSelectReservation: (res: Reservation) => void;
  onSelectEmptySlot: (roomId: string, time: string) => void;
  isDragSelected?: boolean;
  onPointerDownEmpty?: (roomId: string, time: string) => void;
  onPointerEnterEmpty?: (roomId: string, time: string) => void;
  isAdmin?: boolean;
}

export const TimeSlotCell = React.memo<TimeSlotCellProps>(({
  cell,
  onSelectReservation,
  onSelectEmptySlot,
  isDragSelected = false,
  onPointerDownEmpty,
  onPointerEnterEmpty,
  isAdmin = false,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const tooltipPositionRef = useRef<'above' | 'below'>('above');
  const cellRef = useRef<HTMLDivElement>(null);

  // Determine tooltip position based on proximity to sticky header
  // Uses ref instead of state to avoid double-render flicker
  const handleMouseEnter = useCallback(() => {
    if (cellRef.current) {
      const scrollContainer = cellRef.current.closest('[class*="overflow-auto"]');
      if (scrollContainer) {
        const scrollRect = scrollContainer.getBoundingClientRect();
        const cellRect = cellRef.current.getBoundingClientRect();
        const spaceAbove = cellRect.top - scrollRect.top - 70;
        tooltipPositionRef.current = spaceAbove < 200 ? 'below' : 'above';
      }
    }
    setIsHovered(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  // 1. Regular Class (Fixed, no reservation on top)
  if (cell.status === 'fixed') {
    if (!cell.isSpanStart) {
      return (
        <div
          onClick={() => isAdmin && onSelectEmptySlot(cell.roomId, cell.time)}
          className={`w-full h-full border-b border-black/[0.04] ${isAdmin ? 'cursor-pointer hover:bg-blue-50/20' : 'cursor-default'}`}
        />
      );
    }

    const span = cell.spanSlots || 1;
    const heightPx = span * 48 - 4;
    const isSingleSlot = span === 1;

    return (
      <div
        ref={cellRef}
        className="relative w-full h-full p-0.5"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div
          style={{ height: `${heightPx}px` }}
          onClick={() => isAdmin && onSelectEmptySlot(cell.roomId, cell.time)}
          className={`apple-pressable absolute inset-x-1 top-0.5 z-10 rounded-xl bg-fixed-hatch border border-black/15 shadow-apple-sm flex flex-col justify-between overflow-hidden group transition-all ${
            isSingleSlot ? 'p-1.5 px-2' : 'p-2'
          } ${
            isAdmin ? 'cursor-pointer hover:border-[#0071E3]/50 hover:bg-white/90' : 'cursor-default'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5 min-w-0">
              <span
                className={`inline-flex items-center gap-1 text-[11.5px] font-bold px-2 py-0.5 rounded-md shrink-0 shadow-apple-sm ${getProgramTypeBadgeClass(cell.fixedClass?.programType)}`}
              >
                <Lock className="w-3 h-3 stroke-[2.2] shrink-0" />
                <span>{cell.fixedClass?.programType || '정규수업'}</span>
              </span>
              <span className="text-[11px] text-[#86868B] font-mono font-medium shrink-0 whitespace-nowrap">
                {cell.fixedClass?.startTime}~{cell.fixedClass?.endTime}
              </span>
            </div>
            <div className="text-[12.5px] font-bold text-[#1D1D1F] line-clamp-2 leading-snug break-words mt-0.5">
              {cell.fixedClass?.courseName}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#6E6E73] pt-1 border-t border-black/[0.04] mt-auto min-w-0">
            <div className="flex items-center gap-1 truncate font-medium min-w-0">
              <User className="w-3 h-3 text-[#86868B] shrink-0" />
              <span className="truncate">{cell.fixedClass?.professor || '교수'}</span>
            </div>

            {/* Quick action overlay indicator */}
            <span className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 text-[10px] font-semibold text-[#0071E3] bg-[#0071E3]/10 px-1.5 py-0.5 rounded shrink-0">
              <Plus className="w-2.5 h-2.5" /> 중복대관
            </span>
          </div>
        </div>

        {/* Floating Physics Tooltip */}
        {isHovered && cell.fixedClass && <CourseTooltip course={cell.fixedClass} position={tooltipPositionRef.current} />}
      </div>
    );
  }

  // 2. Booked Reservation (including those placed on top of a regular class)
  if (cell.status === 'booked') {
    if (!cell.isSpanStart) {
      return <div className="w-full h-full border-b border-black/[0.04]" />;
    }

    const span = cell.spanSlots || 1;
    const heightPx = span * 48 - 4;
    const isSingleSlot = span === 1;
    const isConflict = cell.hasClassConflict;
    const isAcknowledged = cell.isConflictAcknowledged;
    const isExam = cell.isExamReservation || cell.reservation?.category === '시험';
    const isClassReservation = cell.reservation?.category === '수업';

    return (
      <div
        ref={cellRef}
        className="relative w-full h-full p-0.5"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div
          onClick={() => {
            if (isAdmin && cell.reservation) {
              onSelectReservation(cell.reservation);
            }
          }}
          style={{ height: `${heightPx}px` }}
          className={`apple-pressable absolute inset-x-1 top-0.5 z-10 rounded-xl text-white shadow-apple-md flex flex-col justify-between overflow-hidden transition-all ${
            isSingleSlot ? 'p-1.5 px-2' : 'p-2'
          } ${
            isAdmin ? 'cursor-pointer hover:brightness-105' : 'cursor-default'
          } ${getReservationBackgroundClass(isExam, isClassReservation, isConflict, isAcknowledged)}`}
        >
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-1 mb-0.5 min-w-0">
              <span className="text-[10.5px] font-medium text-white/95 bg-white/20 px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0 whitespace-nowrap">
                <Clock className="w-2.5 h-2.5 shrink-0" />
                <span>{cell.reservation?.startTime}~{cell.reservation?.endTime}</span>
              </span>

              <div className="flex items-center gap-1 shrink-0">
                {isExam ? (
                  <span
                    title="시험 대관"
                    className="px-2 py-0.5 rounded-md text-[11.5px] font-extrabold bg-white text-purple-900 flex items-center gap-0.5 shrink-0 shadow-apple-sm border border-purple-200"
                  >
                    시험
                  </span>
                ) : isClassReservation ? (
                  <span
                    title="수업 및 보강 대관"
                    className="px-2 py-0.5 rounded-md text-[11.5px] font-extrabold bg-white text-emerald-900 flex items-center gap-0.5 shrink-0 shadow-apple-sm border border-emerald-200"
                  >
                    수업
                  </span>
                ) : null}

                {isConflict && (
                  isAcknowledged ? (
                    <span
                      title={`정규 수업 [${cell.fixedClass?.courseName || '수업'}] 위에 중복 편성되었으나 확인 완료된 대관입니다`}
                      className="px-1.5 py-0.5 rounded-md text-[10.5px] font-bold bg-emerald-500/95 text-white flex items-center gap-0.5 shrink-0 shadow-apple-sm"
                    >
                      <Check className="w-2.5 h-2.5" /> 확인됨
                    </span>
                  ) : (
                    <span
                      title={`정규 수업 [${cell.fixedClass?.courseName || '수업'}] 위에 중복 편성된 대관입니다`}
                      className="px-1.5 py-0.5 rounded-md text-[10.5px] font-bold bg-amber-400 text-black flex items-center gap-0.5 shrink-0 shadow-apple-sm"
                    >
                      <AlertTriangle className="w-2.5 h-2.5" /> 수업 중복
                    </span>
                  )
                )}
              </div>
            </div>

            <div className="text-[12.5px] font-bold text-white line-clamp-2 leading-snug break-words mt-0.5">
              {cell.reservation?.purpose}
            </div>
          </div>

          <div className="text-[11px] text-white/95 flex items-center justify-between gap-1 font-medium pt-0.5 mt-auto min-w-0">
            <div className="flex items-center gap-1 truncate min-w-0">
              <User className="w-3 h-3 shrink-0" />
              <span className="truncate">{isAdmin ? cell.reservation?.applicant : (cell.reservation?.applicant || '대관 완료')}</span>
            </div>

            {isConflict && cell.fixedClass && (
              <span className="text-[9.5px] text-amber-200/95 truncate max-w-[80px] shrink-0">
                ({cell.fixedClass.courseName})
              </span>
            )}
          </div>
        </div>

        {/* Floating Physics Tooltip for Reservation */}
        {isHovered && cell.reservation && (
          <ReservationTooltip
            reservation={cell.reservation}
            fixedClass={cell.fixedClass}
            hasConflict={isConflict}
            isAdmin={isAdmin}
            position={tooltipPositionRef.current}
          />
        )}
      </div>
    );
  }

  // 3. Available Empty Slot
  return (
    <div
      onClick={() => isAdmin && onSelectEmptySlot(cell.roomId, cell.time)}
      onPointerDown={() => isAdmin && onPointerDownEmpty?.(cell.roomId, cell.time)}
      onPointerEnter={() => isAdmin && onPointerEnterEmpty?.(cell.roomId, cell.time)}
      className={`w-full h-full border-b border-r border-black/[0.06] transition-colors group flex items-center justify-center ${
        isAdmin ? 'cursor-pointer' : 'cursor-default'
      } ${
        isDragSelected
          ? 'bg-blue-100/70'
          : 'bg-white hover:bg-black/[0.02]'
      }`}
    >
      {isAdmin && (
        <span className="text-[10px] text-black/0 group-hover:text-black/30 font-semibold select-none transition-colors">
          + 대관
        </span>
      )}
    </div>
  );
});
