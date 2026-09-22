import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Clock, Building2, Users } from 'lucide-react';
import { Room, Reservation, MatrixCellData } from '../types/reservation';
import { TIME_SLOTS, timeToMinutes } from '../hooks/useReservationStore';
import { TimeSlotCell } from './TimeSlotCell';

interface TimeTableMatrixProps {
  rooms: Room[];
  matrixData: Record<string, Record<string, MatrixCellData>>;
  selectedDate?: string;
  onSelectReservation: (res: Reservation) => void;
  onOpenBookingRange: (roomId: string, startTime: string, endTime: string) => void;
  isAdmin?: boolean;
}

export const TimeTableMatrix: React.FC<TimeTableMatrixProps> = React.memo(({
  rooms,
  matrixData,
  selectedDate,
  onSelectReservation,
  onOpenBookingRange,
  isAdmin = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevDateRef = useRef(selectedDate);
  const laserDirRef = useRef<'next' | 'prev' | null>(null);

  if (selectedDate && prevDateRef.current && selectedDate !== prevDateRef.current) {
    laserDirRef.current = selectedDate > prevDateRef.current ? 'next' : 'prev';
    prevDateRef.current = selectedDate;
  } else if (selectedDate && !prevDateRef.current) {
    prevDateRef.current = selectedDate;
  }

  useEffect(() => {
    if (laserDirRef.current) {
      const timer = setTimeout(() => {
        laserDirRef.current = null;
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [selectedDate]);

  // Drag selection state for multi-slot booking
  const [dragState, setDragState] = useState<{
    isDragging: boolean;
    roomId: string | null;
    startTime: string | null;
    currentTime: string | null;
  }>({
    isDragging: false,
    roomId: null,
    startTime: null,
    currentTime: null,
  });

  // Handle pointer down on an empty slot
  const handlePointerDownEmpty = useCallback((roomId: string, time: string) => {
    if (!isAdmin) return;
    setDragState({
      isDragging: true,
      roomId,
      startTime: time,
      currentTime: time,
    });
  }, [isAdmin]);

  // Handle pointer hover while dragging
  const handlePointerEnterEmpty = useCallback((roomId: string, time: string) => {
    setDragState(prev => {
      if (prev.isDragging && prev.roomId === roomId) {
        return { ...prev, currentTime: time };
      }
      return prev;
    });
  }, []);

  // End drag gesture globally
  useEffect(() => {
    const handlePointerUp = () => {
      if (dragState.isDragging && dragState.roomId && dragState.startTime && dragState.currentTime) {
        const sIdx = TIME_SLOTS.indexOf(dragState.startTime);
        const cIdx = TIME_SLOTS.indexOf(dragState.currentTime);

        const startIdx = Math.min(sIdx, cIdx);
        const endIdx = Math.max(sIdx, cIdx);

        const startTime = TIME_SLOTS[startIdx];
        // Calculate end time: one slot past endIdx (30 mins later)
        const nextTimeIdx = endIdx + 1;
        let endTime: string;
        if (nextTimeIdx < TIME_SLOTS.length) {
          endTime = TIME_SLOTS[nextTimeIdx];
        } else {
          // 21:00 + 30 mins = 21:30
          endTime = '21:30';
        }

        onOpenBookingRange(dragState.roomId, startTime, endTime);
      }

      setDragState({
        isDragging: false,
        roomId: null,
        startTime: null,
        currentTime: null,
      });
    };

    window.addEventListener('pointerup', handlePointerUp);
    return () => window.removeEventListener('pointerup', handlePointerUp);
  }, [dragState, onOpenBookingRange]);

  // Determine if a slot is currently in the drag selection
  const isSlotDragSelected = (roomId: string, time: string) => {
    if (!dragState.isDragging || dragState.roomId !== roomId || !dragState.startTime || !dragState.currentTime) {
      return false;
    }
    const sMin = Math.min(timeToMinutes(dragState.startTime), timeToMinutes(dragState.currentTime));
    const eMin = Math.max(timeToMinutes(dragState.startTime), timeToMinutes(dragState.currentTime));
    const tMin = timeToMinutes(time);
    return tMin >= sMin && tMin <= eMin;
  };

  // Click on single empty slot
  const handleSelectEmptySlot = useCallback((roomId: string, time: string) => {
    if (!isAdmin) return;
    // If not dragging, open with 1 hour default duration
    const tIdx = TIME_SLOTS.indexOf(time);
    const nextIdx = Math.min(tIdx + 2, TIME_SLOTS.length - 1);
    const endTime = tIdx + 2 < TIME_SLOTS.length ? TIME_SLOTS[nextIdx] : '21:30';
    onOpenBookingRange(roomId, time, endTime);
  }, [isAdmin, onOpenBookingRange]);

  if (rooms.length === 0) {
    return (
      <div className="flex-1 w-full flex flex-col items-center justify-center bg-[#F5F5F7] p-8 text-center select-none">
        <div className="w-16 h-16 rounded-3xl bg-white shadow-apple-sm flex items-center justify-center text-[#0071E3] mb-4 border border-black/[0.06]">
          <Building2 className="w-8 h-8 stroke-[1.5]" />
        </div>
        <h3 className="text-[17px] font-semibold text-[#1D1D1F] tracking-tight">
          등록된 강의실이 없습니다
        </h3>
        <p className="text-[13px] text-[#86868B] max-w-md mt-1.5 leading-relaxed">
          대관 관리를 시작하려면 상단의 <strong>[강의실 관리]</strong>에서 호실을 직접 추가하거나, <strong>[시간표 엑셀 업로드]</strong>를 통해 대학 공식 시간표(.xls)를 등록해 주세요.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="flex-1 w-full overflow-auto bg-[#F5F5F7] select-none relative"
    >
      {/* Apple Subtle Date Transition Laser Sweep Indicator */}
      {laserDirRef.current && (
        <div key={selectedDate} className="sticky top-0 left-0 right-0 z-40 h-0 overflow-visible pointer-events-none">
          <div
            className={`w-full h-[2.5px] ${
              laserDirRef.current === 'prev'
                ? 'bg-gradient-to-l from-transparent via-[#0071E3] to-transparent animate-laser-sweep-prev'
                : 'bg-gradient-to-r from-transparent via-[#0071E3] to-transparent animate-laser-sweep'
            }`}
          />
        </div>
      )}

      <div className="inline-block min-w-full align-top border-separate border-spacing-0">
        <table className="w-full border-separate border-spacing-0">
          <thead>
            <tr>
              {/* Top-Left Corner (0,0) - Solid background and highest z-index to eliminate bleed-through */}
              <th
                className="sticky top-0 left-0 z-30 w-24 min-w-[96px] max-w-[96px] h-16 bg-white border-r border-b border-black/[0.08] shadow-[2px_0_8px_rgba(0,0,0,0.06)] p-2 text-center align-middle"
              >
                <div className="flex flex-col items-center justify-center">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-[#86868B]">
                    <Clock className="w-3.5 h-3.5 text-[#0071E3]" />
                    <span>시간 / 호실</span>
                  </div>
                  <span className="text-[9px] text-[#A1A1A6] font-mono mt-0.5">
                    30분 단위
                  </span>
                </div>
              </th>

              {/* Room Header Columns (Sticky Top) */}
              {rooms.map((room, index) => (
                <th
                  key={room.id}
                  className="sticky top-0 z-20 min-w-[168px] max-w-[210px] h-[70px] bg-white border-r border-b border-black/[0.08] shadow-apple-sm px-3.5 py-2 text-left align-middle select-none group relative hover:bg-slate-50/80 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    {/* Left: Room Name & Details */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="text-[15px] font-bold text-[#1D1D1F] tracking-tight truncate">
                          {room.name}
                        </span>
                        {room.isVisible === false && (
                          <span
                            className="px-1.5 py-0.2 rounded text-[9.5px] font-semibold bg-amber-50 text-amber-800 border border-amber-200/80 shrink-0"
                            title="이 호실은 상시 숨김 설정되어 있으나 해당 일자에 대관 일정이 있어 자동으로 표시되었습니다"
                          >
                            대관 포함
                          </span>
                        )}
                      </div>
                      <div className="text-[11.5px] text-[#86868B] truncate mt-0.5 flex items-center gap-1">
                        <span className="font-semibold text-[#1D1D1F]">{room.floor}층</span>
                        <span>·</span>
                        <span className="text-[#48484A] font-medium truncate">{room.type}</span>
                      </div>
                    </div>

                    {/* Right: High-Visibility Capacity Badge & Equipment */}
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[12.5px] font-bold bg-[#0071E3] text-white shadow-apple-sm tracking-tight whitespace-nowrap"
                        title={`최대 수용 정원: ${room.capacity}석`}
                      >
                        <Users className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                        <span>{room.capacity}석</span>
                      </span>

                      <div className="flex items-center gap-1 text-[11px]">
                        {room.hasProjector !== false && (
                          <span
                            className="px-1 py-0.2 rounded text-[10px] bg-blue-50 text-[#0071E3] font-medium"
                            title="빔프로젝터 구비"
                          >
                            📽️
                          </span>
                        )}
                        {room.hasTv && (
                          <span
                            className="px-1 py-0.2 rounded text-[10px] bg-purple-50 text-purple-700 font-medium"
                            title="TV / 대형 디스플레이 구비"
                          >
                            📺
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Rich Room Detail Hover Card - 100% Solid Opaque Pure White Background (Zero Bleed-Through) */}
                  <div
                    className={`opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-150 pointer-events-none absolute top-[calc(100%+8px)] ${
                      index === 0
                        ? 'left-1'
                        : index === rooms.length - 1
                        ? 'right-1'
                        : 'left-1/2 -translate-x-1/2'
                    } z-50 w-72 rounded-2xl bg-white shadow-[0_16px_48px_rgba(0,0,0,0.22)] border border-slate-200 text-left text-[#1D1D1F] overflow-hidden`}
                  >
                    {/* Arrow notch */}
                    <div
                      className={`absolute -top-1.5 w-3 h-3 bg-slate-50 rotate-45 border-t border-l border-slate-200 z-10 ${
                        index === 0
                          ? 'left-6'
                          : index === rooms.length - 1
                          ? 'right-6'
                          : 'left-1/2 -translate-x-1/2'
                      }`}
                    />

                    {/* Card Header (Solid Slate-50) */}
                    <div className="bg-slate-50 p-3.5 border-b border-slate-200/80 flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[17px] font-bold text-slate-900 tracking-tight">
                            {room.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-blue-100 text-[#0071E3] border border-blue-200">
                            {room.type}
                          </span>
                        </div>
                        <div className="text-[12px] font-medium text-slate-500 mt-1">
                          {room.building} {room.floor}층 {room.code ? `(${room.code})` : ''}
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[12.5px] font-bold bg-[#0071E3] text-white shadow-sm whitespace-nowrap shrink-0">
                        <Users className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>{room.capacity}석</span>
                      </span>
                    </div>

                    {/* Detailed Specs List (Solid Pure White) */}
                    <div className="bg-white p-3.5 space-y-2.5 text-[12.5px]">
                      <div className="flex items-center justify-between text-slate-600">
                        <span className="flex items-center gap-1.5 font-medium text-slate-700">
                          <Users className="w-4 h-4 text-[#0071E3]" /> 수용 정원
                        </span>
                        <strong className="text-slate-900 font-bold text-[13px]">{room.capacity}명 ({room.capacity}석)</strong>
                      </div>

                      <div className="flex items-center justify-between text-slate-600">
                        <span className="flex items-center gap-1.5 font-medium text-slate-700">
                          <span>📽️</span> 빔프로젝터
                        </span>
                        <span className={`font-semibold ${room.hasProjector !== false ? 'text-emerald-700' : 'text-slate-400'}`}>
                          {room.hasProjector !== false ? '구비 완료' : '미구비'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600">
                        <span className="flex items-center gap-1.5 font-medium text-slate-700">
                          <span>📺</span> 대형 TV / 디스플레이
                        </span>
                        <span className={`font-semibold ${room.hasTv ? 'text-purple-700' : 'text-slate-400'}`}>
                          {room.hasTv ? '구비 완료' : '미구비'}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-slate-600">
                        <span className="font-medium text-slate-700">운영 상태</span>
                        <span className="text-slate-800 font-semibold">
                          {room.isVisible === false ? '대관 포함 임시 표시' : '정규 운영 강의실'}
                        </span>
                      </div>

                      {room.tags && room.tags.length > 0 && (
                        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap gap-1.5">
                          {room.tags.map((tag, tIdx) => (
                            <span
                              key={tIdx}
                              className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200/60"
                            >
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>

          <tbody key={selectedDate} className="animate-date-fade-micro">
            {TIME_SLOTS.map((time) => (
              <tr key={time} className="h-12">
                {/* Time Axis Column (Sticky Left) - Solid 100% white to prevent scrolled rooms bleeding through */}
                <td
                  className="sticky left-0 z-20 w-24 min-w-[96px] max-w-[96px] h-12 bg-white border-r border-b border-black/[0.08] shadow-[2px_0_8px_rgba(0,0,0,0.05)] text-center px-2 py-1 align-middle select-none"
                >
                  <div className="flex flex-col items-center justify-center leading-tight">
                    <span className="text-[13px] font-semibold text-[#1D1D1F] tracking-tight">
                      {time}
                    </span>
                    <span className="text-[10.5px] text-[#86868B] font-medium mt-0.5">
                      ~ {time.endsWith(':00') ? time.replace(':00', ':30') : `${parseInt(time.split(':')[0], 10) + 1}:00`}
                    </span>
                  </div>
                </td>

                {/* Room Slots for this Time */}
                {rooms.map(room => {
                  const cell = matrixData[room.id]?.[time] || {
                    roomId: room.id,
                    time,
                    status: 'empty',
                  };

                  return (
                    <td
                      key={`${room.id}-${time}`}
                      className="relative h-12 p-0 align-top border-b border-r border-black/[0.06] bg-white"
                    >
                      <TimeSlotCell
                        cell={cell}
                        isAdmin={isAdmin}
                        onSelectReservation={onSelectReservation}
                        onSelectEmptySlot={handleSelectEmptySlot}
                        isDragSelected={isSlotDragSelected(room.id, time)}
                        onPointerDownEmpty={handlePointerDownEmpty}
                        onPointerEnterEmpty={handlePointerEnterEmpty}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});
