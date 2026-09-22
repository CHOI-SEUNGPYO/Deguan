import React, { useState } from 'react';
import { Calendar, Building2, Layers, ShieldCheck, Globe } from 'lucide-react';
import { Reservation } from '../types/reservation';
import { useReservationStore } from '../hooks/useReservationStore';
import { ControlPanel } from '../components/ControlPanel';
import { TimeTableMatrix } from '../components/TimeTableMatrix';
import { BookingDetailModal } from '../components/BookingDetailModal';
import { ServerInfoModal } from '../components/ServerInfoModal';
import { FontSizeControl } from '../components/FontSizeControl';

interface PublicViewPageProps {
  store: ReturnType<typeof useReservationStore>;
  availableFloors: number[];
  hiddenRoomsCount: number;
  onNavigateToAdmin: () => void;
}

export const PublicViewPage: React.FC<PublicViewPageProps> = ({
  store,
  availableFloors,
  hiddenRoomsCount,
  onNavigateToAdmin,
}) => {
  const {
    rooms,
    filteredRooms,
    regularClasses,
    matrixData,
    selectedDate,
    setSelectedDate,
    filters,
    setFilters,
    stats,
    activeSemester,
    semesters,
    systemConfig,
  } = store;

  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const [isServerInfoOpen, setIsServerInfoOpen] = useState(false);

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-[#F5F5F7]">
      {/* 1. Public Header */}
      <header className="sticky top-0 z-40 w-full apple-glass border-b border-black/[0.06] px-6 py-2.5 flex items-center justify-between shrink-0">
        {/* Brand & Academic Info */}
        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#0071E3] to-[#47A3FF] flex items-center justify-center text-white shadow-apple-sm shadow-blue-500/20 shrink-0">
            <Calendar className="w-4.5 h-4.5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[16px] font-semibold text-[#1D1D1F] tracking-tight">
                {systemConfig?.systemTitle || '강의실 대관 관리 시스템'}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-black/[0.05] text-[#6E6E73] whitespace-nowrap">
                {activeSemester?.name || (semesters && semesters[0]?.name) || `${new Date().getFullYear()}학년도 ${(new Date().getMonth() + 1) >= 8 ? 2 : 1}학기`}
              </span>
            </div>
            <p className="text-[11.5px] text-[#86868B] flex items-center gap-1 font-normal mt-0.5">
              <Building2 className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>{systemConfig?.subtitle || '종합 공간 매트릭스'}</span>
              {systemConfig?.department && (
                <span className="text-[#6E6E73] font-medium">· {systemConfig.department}</span>
              )}
            </p>
          </div>
        </div>

        {/* Real-time Status Stats & Navigation to Admin */}
        <div className="flex items-center gap-5">
          <div className="hidden lg:flex items-center gap-4 text-[12px] text-[#6E6E73]">
            <div className="flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>총 <strong className="font-semibold text-[#1D1D1F]">{stats.roomCount}개</strong> 호실</span>
            </div>
            <div className="w-px h-3 bg-black/10" />
            <div>
              당일 대관: <strong className="font-semibold text-[#1D1D1F]">{stats.todayReservationsCount}건</strong>
            </div>
            <div className="w-px h-3 bg-black/10" />
            <div className="flex items-center gap-1.5">
              <span>가동률:</span>
              <div className="flex items-center gap-1.5">
                <div className="w-16 h-1.5 bg-black/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0071E3] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(stats.utilizationRate, 100)}%` }}
                  />
                </div>
                <span className="font-semibold text-[#1D1D1F] text-[11px] min-w-[28px]">{stats.utilizationRate}%</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <FontSizeControl />
            <span className="hidden sm:inline-flex px-2.5 py-1 rounded-xl text-[11.5px] font-medium bg-black/[0.04] text-[#6E6E73] border border-black/[0.04]">
              일반 열람 모드
            </span>
            <button
              onClick={() => setIsServerInfoOpen(true)}
              title="다른 기기(스마트폰, 태블릿, 다른 PC)에서 접속할 수 있는 네트워크 웹 주소를 확인합니다."
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/90 hover:bg-blue-100 text-[#0071E3] border border-blue-200/80 text-[12px] font-semibold shadow-apple-sm transition-all whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>접속 안내</span>
            </button>
            <button
              onClick={onNavigateToAdmin}
              title="관리자 콘솔로 이동하여 시간표 수정, 강의실 관리 및 대관 승인을 진행합니다."
              className="apple-pressable flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-white hover:bg-black/[0.03] text-[#1D1D1F] border border-black/[0.12] text-[12.5px] font-semibold shadow-apple-sm transition-all whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>관리자 콘솔 ↗</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Top Control Panel: Date picker, filters, search & legend (No Admin Conflict or Excel Export) */}
      <div className="shrink-0">
        <ControlPanel
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
          filters={filters}
          onFilterChange={setFilters}
          totalFilteredCount={filteredRooms.length}
          hiddenRoomsCount={hiddenRoomsCount}
          availableFloors={availableFloors}
          activeSemester={activeSemester}
          conflictSummary={store.conflictSummary}
          onOpenConflictInspector={() => {}}
        />
      </div>

      {/* 3. 2D Sticky Freeze Time Table Matrix (Read-Only mode) */}
      <div className="flex-1 min-h-0 w-full overflow-hidden flex flex-col">
        <TimeTableMatrix
          rooms={filteredRooms}
          matrixData={matrixData}
          selectedDate={selectedDate}
          isAdmin={false}
          onSelectReservation={res => {
            setSelectedReservation(res);
          }}
          onOpenBookingRange={() => {}}
        />
      </div>

      {/* 4. Read-Only Booking Details Modal */}
      <BookingDetailModal
        isOpen={Boolean(selectedReservation)}
        reservation={selectedReservation}
        rooms={rooms}
        regularClasses={regularClasses}
        onClose={() => setSelectedReservation(null)}
        onCancelReservation={() => {}}
        isAdmin={false}
      />

      {/* 5. Server Information & Web Access Guide Modal */}
      <ServerInfoModal
        isOpen={isServerInfoOpen}
        onClose={() => setIsServerInfoOpen(false)}
        serverInfo={store.serverInfo}
      />
    </div>
  );
};
