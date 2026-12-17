import React, { useRef, useState, useEffect } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Search,
  SlidersHorizontal,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  Eye,
  Projector,
  Tv,
  Check,
  X,
  Plus,
} from 'lucide-react';
import { FilterState, FloorFilter, CapacityFilter, RoomTypeFilter, Semester, ConflictSummary } from '../types/reservation';
import { getDayOfWeekFromDate, getTodayDateString, addDays } from '../hooks/useReservationStore';

interface ControlPanelProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
  filters: FilterState;
  onFilterChange: (filters: Partial<FilterState>) => void;
  totalFilteredCount: number;
  hiddenRoomsCount?: number;
  availableFloors?: number[];
  activeSemester: Semester | null;
  conflictSummary: ConflictSummary;
  onOpenConflictInspector: () => void;
  onOpenNewBooking?: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({
  selectedDate,
  onDateChange,
  filters,
  onFilterChange,
  totalFilteredCount,
  hiddenRoomsCount = 0,
  availableFloors,
  activeSemester,
  conflictSummary,
  onOpenConflictInspector,
  onOpenNewBooking,
}) => {
  const dateInputRef = useRef<HTMLInputElement>(null);
  const { dayName } = getDayOfWeekFromDate(selectedDate);

  // Navigate to previous day
  const handlePrevDay = () => {
    onDateChange(addDays(selectedDate, -1));
  };

  // Navigate to next day
  const handleNextDay = () => {
    onDateChange(addDays(selectedDate, 1));
  };

  // Go to today (real today)
  const handleToday = () => {
    onDateChange(getTodayDateString());
  };

  const floorOptions: ('all' | number)[] = availableFloors && availableFloors.length > 0
    ? ['all', ...Array.from(new Set(availableFloors)).sort((a, b) => a - b)]
    : ['all', 1, 2, 3];

  return (
    <div className="w-full bg-[#F5F5F7] px-6 py-2.5 flex flex-col gap-2.5 border-b border-black/[0.06]">
      {/* Tier 1: Date Navigation & Semester Status (Left) + Search & Export (Right) */}
      <div className="flex items-center justify-between gap-4">
        {/* Date Navigation & Status Badges */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div data-tour="date-nav" className="inline-flex items-center bg-white rounded-2xl p-1 shadow-apple-sm border border-black/[0.06]">
            <button
              onClick={handlePrevDay}
              title="이전 일자"
              className="apple-pressable p-1.5 rounded-xl hover:bg-black/[0.04] text-[#1D1D1F] transition-colors shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div
              onClick={() => dateInputRef.current?.showPicker()}
              className="apple-pressable px-2.5 py-1 flex items-center gap-2 cursor-pointer hover:bg-black/[0.03] rounded-xl transition-colors shrink-0"
            >
              <CalendarIcon className="w-4 h-4 text-[#0071E3] shrink-0" />
              <div className="flex items-center justify-center min-w-[125px]">
                <span className="text-[13.5px] font-semibold text-[#1D1D1F] tracking-tight whitespace-nowrap">
                  {selectedDate} ({dayName})
                </span>
              </div>
              <input
                ref={dateInputRef}
                type="date"
                value={selectedDate}
                onChange={e => e.target.value && onDateChange(e.target.value)}
                className="sr-only"
              />
            </div>

            <button
              onClick={handleNextDay}
              title="다음 일자"
              className="apple-pressable p-1.5 rounded-xl hover:bg-black/[0.04] text-[#1D1D1F] transition-colors shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={handleToday}
            className="apple-pressable px-2.5 py-1.5 rounded-xl bg-white text-[#1D1D1F] text-[12.5px] font-medium shadow-apple-sm border border-black/[0.06] hover:bg-black/[0.02] transition-colors whitespace-nowrap shrink-0"
          >
            오늘
          </button>

          {/* Semester Badge */}
          {activeSemester ? (
            <span
              title={`운영 기간: ${activeSemester.startDate} ~ ${activeSemester.endDate}`}
              className="px-2.5 py-1.5 bg-blue-50 text-[#0071E3] font-semibold text-[12px] rounded-xl border border-blue-200/60 flex items-center gap-1.5 shadow-apple-sm whitespace-nowrap shrink-0"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#0071E3] inline-block shrink-0" />
              {activeSemester.name}
            </span>
          ) : (
            <span
              title="현재 일자는 정규 학기 운영 기간 외(방학)로 분류되어 모든 슬롯이 전면 개방됩니다."
              className="px-2.5 py-1.5 bg-emerald-50 text-emerald-700 font-semibold text-[12px] rounded-xl border border-emerald-200/60 flex items-center gap-1.5 shadow-apple-sm whitespace-nowrap shrink-0"
            >
              <span>🌴 방학 / 학기 외 기간</span>
            </span>
          )}

          {/* Midterm Exam Period Badge */}
          {activeSemester?.midtermStartDate && activeSemester?.midtermEndDate &&
           selectedDate >= activeSemester.midtermStartDate && selectedDate <= activeSemester.midtermEndDate && (
            <span
              title={`중간고사 기간 (${activeSemester.midtermStartDate} ~ ${activeSemester.midtermEndDate}): 학부 수업은 미표시되며 대학원 수업만 진행됩니다.`}
              className="px-2.5 py-1.5 bg-purple-100 text-purple-900 font-bold text-[12px] rounded-xl border border-purple-300 flex items-center gap-1.5 shadow-apple-sm whitespace-nowrap shrink-0 animate-pulse"
            >
              <span>📝 중간고사 기간</span>
            </span>
          )}

          {/* Final Exam Period Badge */}
          {activeSemester?.finalStartDate && activeSemester?.finalEndDate &&
           selectedDate >= activeSemester.finalStartDate && selectedDate <= activeSemester.finalEndDate && (
            <span
              title={`기말고사 기간 (${activeSemester.finalStartDate} ~ ${activeSemester.finalEndDate}): 학부 수업은 미표시되며 대학원 수업만 진행됩니다.`}
              className="px-2.5 py-1.5 bg-purple-100 text-purple-900 font-bold text-[12px] rounded-xl border border-purple-300 flex items-center gap-1.5 shadow-apple-sm whitespace-nowrap shrink-0 animate-pulse"
            >
              <span>🎓 기말고사 기간</span>
            </span>
          )}

          {/* Make-up Week / Schedule Shift Override Badge */}
          {activeSemester?.dateOverrides && activeSemester.dateOverrides[selectedDate] && (
            <span
              title={`보강 요일 대체: 본 일자는 [${activeSemester.dateOverrides[selectedDate]}요일] 수업 시간표로 대체되어 진행됩니다.`}
              className="px-2.5 py-1.5 bg-emerald-100 text-emerald-900 font-bold text-[12px] rounded-xl border border-emerald-300 flex items-center gap-1.5 shadow-apple-sm whitespace-nowrap shrink-0"
            >
              <span>🔄 보강일: {activeSemester.dateOverrides[selectedDate]}요일 수업 진행</span>
            </span>
          )}

          {activeSemester?.makeupStartDate && activeSemester?.makeupEndDate &&
           selectedDate >= activeSemester.makeupStartDate && selectedDate <= activeSemester.makeupEndDate &&
           (!activeSemester?.dateOverrides || !activeSemester.dateOverrides[selectedDate]) && (
            <span
              title={`보강주간 (${activeSemester.makeupStartDate} ~ ${activeSemester.makeupEndDate})`}
              className="px-2.5 py-1.5 bg-emerald-50 text-emerald-800 font-semibold text-[12px] rounded-xl border border-emerald-200 flex items-center gap-1.5 shadow-apple-sm whitespace-nowrap shrink-0"
            >
              <span>🔄 보강주간</span>
            </span>
          )}

          {/* Conflict / Overlap Monitor Pills */}
          <div data-tour="conflict-badge" className="flex items-center gap-1.5 shrink-0">
            {conflictSummary.unacknowledgedClassOverlapCount > 0 && (
              <button
                onClick={onOpenConflictInspector}
                title={`${conflictSummary.semesterName || '이번 학기'} 정규 수업 중복 ${conflictSummary.unacknowledgedClassOverlapCount}건이 아직 미확인 상태입니다.`}
                className="apple-pressable px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[12px] rounded-xl border border-amber-300/80 flex items-center gap-1.5 shadow-apple-sm transition-colors whitespace-nowrap shrink-0"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>수업 중복: {conflictSummary.unacknowledgedClassOverlapCount}건</span>
              </button>
            )}

            {conflictSummary.unacknowledgedReservationCollisionCount > 0 && (
              <button
                onClick={onOpenConflictInspector}
                title="동일 호실에 시간이 겹친 이중 예약 대관 건수입니다!"
                className="apple-pressable px-2.5 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-800 font-semibold text-[12px] rounded-xl border border-rose-300/80 flex items-center gap-1.5 shadow-apple-sm transition-colors whitespace-nowrap shrink-0"
              >
                <AlertOctagon className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                <span>대관 충돌: {conflictSummary.unacknowledgedReservationCollisionCount}건</span>
              </button>
            )}

            {conflictSummary.unacknowledgedCount === 0 && conflictSummary.totalConflictCount > 0 && (
              <button
                onClick={onOpenConflictInspector}
                title="이번 학기 모든 중복/충돌 내역이 확인 완료 처리되었습니다."
                className="apple-pressable px-2.5 py-1.5 bg-black/[0.03] hover:bg-black/[0.06] text-[#6E6E73] font-medium text-[11.5px] rounded-xl border border-black/[0.06] flex items-center gap-1.5 shadow-apple-sm transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#34C759] shrink-0" />
                <span>중복 확인 ({conflictSummary.totalConflictCount})</span>
              </button>
            )}

            {conflictSummary.totalConflictCount === 0 && (
              <button
                onClick={onOpenConflictInspector}
                title="이번 학기 전체 일정 중 수업 겹침이나 대관 충돌이 없습니다."
                className="apple-pressable px-2.5 py-1.5 bg-white hover:bg-black/[0.02] text-[#1D1D1F] text-[12px] font-medium rounded-xl border border-black/[0.08] flex items-center gap-1.5 shadow-apple-sm transition-colors whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>중복 없음</span>
              </button>
            )}
          </div>
        </div>

        {/* Search & Export Controls (Right side of Tier 1) */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="relative w-64 sm:w-80">
            <Search className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="호실명, 신청자, 행사/과목명, 교수 검색..."
              value={filters.searchQuery}
              onChange={e => onFilterChange({ searchQuery: e.target.value })}
              className="w-full pl-9 pr-8 py-1.5 text-[12.5px] bg-white rounded-xl border border-black/[0.08] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F] placeholder-[#86868B]"
            />
            {filters.searchQuery && (
              <button
                onClick={() => onFilterChange({ searchQuery: '' })}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full hover:bg-black/5 text-[#86868B] hover:text-[#1D1D1F] transition-colors"
                title="검색어 지우기"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {onOpenNewBooking && (
            <button
              data-tour="new-booking"
              onClick={onOpenNewBooking}
              className="apple-pressable flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-medium shadow-apple-sm transition-all shadow-blue-500/20 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>새 대관 등록</span>
            </button>
          )}
        </div>
      </div>

      {/* Tier 2: Dedicated Full-Width Filter Bar (Left) & Legend (Right) */}
      <div className="flex items-center justify-between gap-4 pt-2 border-t border-black/[0.05]">
        {/* All Filters laid out horizontally with generous room */}
        <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-0.5">
          {/* Floor Filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[12px] font-medium text-[#86868B] flex items-center gap-1 whitespace-nowrap">
              <SlidersHorizontal className="w-3.5 h-3.5" /> 층별:
            </span>
            <div className="inline-flex bg-black/[0.05] p-0.5 rounded-xl shrink-0">
              {floorOptions.map(floor => (
                <button
                  key={floor}
                  onClick={() => onFilterChange({ floor })}
                  className={`apple-pressable px-2.5 py-1 text-[12px] font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    filters.floor === floor
                      ? 'bg-white text-[#1D1D1F] shadow-apple-sm font-semibold'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {floor === 'all' ? '전체' : `${floor}층`}
                </button>
              ))}
            </div>
          </div>

          <div className="w-px h-4 bg-black/10 shrink-0" />

          {/* Capacity Filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[12px] font-medium text-[#86868B] whitespace-nowrap">규모:</span>
            <div className="inline-flex bg-black/[0.05] p-0.5 rounded-xl shrink-0">
              {([
                { value: 'all', label: '전체' },
                { value: 30, label: '30석+' },
                { value: 50, label: '50석+' },
                { value: 80, label: '80석+' },
              ] as const).map(cap => (
                <button
                  key={cap.value}
                  onClick={() => onFilterChange({ capacity: cap.value as CapacityFilter })}
                  className={`apple-pressable px-2.5 py-1 text-[12px] font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    filters.capacity === cap.value
                      ? 'bg-white text-[#1D1D1F] shadow-apple-sm font-semibold'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {cap.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-px h-4 bg-black/10 shrink-0" />

          {/* Room Type Filter */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[12px] font-medium text-[#86868B] whitespace-nowrap">유형:</span>
            <div className="inline-flex bg-black/[0.05] p-0.5 rounded-xl shrink-0">
              {([
                { value: 'all', label: '전체' },
                { value: 'lecture', label: '일반강의실' },
                { value: 'lab', label: '전산/CAD실' },
                { value: 'studio', label: '설계실' },
                { value: 'seminar', label: '세미나실' },
              ] as const).map(type => (
                <button
                  key={type.value}
                  onClick={() => onFilterChange({ roomType: type.value as RoomTypeFilter })}
                  className={`apple-pressable px-3 py-1 text-[12px] font-medium rounded-lg transition-all whitespace-nowrap shrink-0 ${
                    filters.roomType === type.value
                      ? 'bg-white text-[#1D1D1F] shadow-apple-sm font-bold text-[#0071E3]'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  {type.label}
                </button>
              ))}
            </div>
          </div>

          <div className="w-px h-4 bg-black/10 shrink-0" />

          {/* Equipment Category Filters */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[12px] font-medium text-[#86868B] whitespace-nowrap">장비:</span>
            <div className="inline-flex bg-black/[0.05] p-0.5 rounded-xl gap-1 shrink-0">
              <button
                onClick={() => onFilterChange({ hasProjector: !filters.hasProjector })}
                className={`apple-pressable px-2.5 py-1 text-[12px] font-medium rounded-lg flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
                  filters.hasProjector
                    ? 'bg-[#0071E3] text-white shadow-apple-sm font-semibold'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
                title={filters.hasProjector ? '빔프로젝터 필터 해제' : '빔프로젝터가 구비된 강의실만 보기'}
              >
                <Projector className="w-3.5 h-3.5 shrink-0" />
                <span>빔프로젝트</span>
                {filters.hasProjector && <Check className="w-3 h-3 ml-0.5 shrink-0" />}
              </button>
              <button
                onClick={() => onFilterChange({ hasTv: !filters.hasTv })}
                className={`apple-pressable px-2.5 py-1 text-[12px] font-medium rounded-lg flex items-center gap-1 transition-all whitespace-nowrap shrink-0 ${
                  filters.hasTv
                    ? 'bg-purple-600 text-white shadow-apple-sm font-semibold'
                    : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                }`}
                title={filters.hasTv ? 'TV 필터 해제' : 'TV / 모니터 디스플레이가 구비된 강의실만 보기'}
              >
                <Tv className="w-3.5 h-3.5 shrink-0" />
                <span>TV</span>
                {filters.hasTv && <Check className="w-3 h-3 ml-0.5 shrink-0" />}
              </button>
            </div>
          </div>
        </div>

        {/* Legend & Room Count (Right side of Tier 2) */}
        <div className="flex items-center gap-4 text-[11px] text-[#6E6E73] shrink-0">
          <div className="flex items-center gap-1.5">
            <span>표시: <strong className="text-[#1D1D1F] font-semibold">{totalFilteredCount}개 호실</strong></span>
            {hiddenRoomsCount !== undefined && hiddenRoomsCount > 0 && (
              <button
                onClick={() => onFilterChange({ showHiddenRooms: !filters.showHiddenRooms })}
                className={`apple-pressable px-2 py-0.5 rounded-lg text-[10.5px] font-semibold flex items-center gap-1 border transition-all ${
                  filters.showHiddenRooms
                    ? 'bg-amber-50 text-amber-800 border-amber-300 shadow-sm'
                    : 'bg-black/[0.04] text-[#6E6E73] hover:text-[#1D1D1F] border-transparent'
                }`}
                title={filters.showHiddenRooms ? '숨김 처리된 호실을 다시 제외합니다' : '상시 숨김 처리된 호실도 시간표에 포함하여 함께 표시합니다'}
              >
                <Eye className="w-3 h-3 shrink-0" />
                <span>숨김 {hiddenRoomsCount}개 {filters.showHiddenRooms ? '숨기기' : '포함'}</span>
              </button>
            )}
          </div>

          <div className="w-px h-3.5 bg-black/10 shrink-0" />

          {/* Legend */}
          <div className="hidden lg:flex items-center gap-3">
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-white border border-black/15 shadow-apple-sm inline-block shrink-0" />
              <span>가용 슬롯</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-fixed-hatch border border-black/15 inline-block shrink-0" />
              <span>정규 수업</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-3 h-3 rounded bg-[#0071E3] border border-blue-600 shadow-apple-sm inline-block shrink-0" />
              <span>대관 완료</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
