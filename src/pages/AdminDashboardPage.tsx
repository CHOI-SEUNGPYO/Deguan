import React, { useState, useCallback } from 'react';
import {
  Calendar,
  Building2,
  Layers,
  BookOpen,
  Settings,
  LogOut,
  ExternalLink,
  ShieldCheck,
  Globe,
  History,
  CalendarRange,
  HelpCircle,
} from 'lucide-react';
import { Reservation } from '../types/reservation';
import { useReservationStore } from '../hooks/useReservationStore';
import { ControlPanel } from '../components/ControlPanel';
import { TimeTableMatrix } from '../components/TimeTableMatrix';
import { BookingModal } from '../components/BookingModal';
import { BookingDetailModal } from '../components/BookingDetailModal';
import { TimetableManagerModal } from '../components/TimetableManagerModal';
import { RoomManagerModal } from '../components/RoomManagerModal';
import { ConflictInspectorModal } from '../components/ConflictInspectorModal';
import { AcademicScheduleModal } from '../components/AcademicScheduleModal';
import { TimetableImportModal } from '../components/TimetableImportModal';
import { BackupModal } from '../components/BackupModal';
import { SecuritySettingsModal } from '../components/SecuritySettingsModal';
import { SettingsHubModal } from '../components/SettingsHubModal';
import { ServerInfoModal } from '../components/ServerInfoModal';
import { ActivityLogModal } from '../components/ActivityLogModal';
import { AdminGuideTour } from '../components/AdminGuideTour';
interface AdminDashboardPageProps {
  store: ReturnType<typeof useReservationStore>;
  availableFloors: number[];
  hiddenRoomsCount: number;
  isDefaultPassword: boolean;
  onNavigateToPublic: () => void;
  onLogout: () => void;
  onExportReservationsExcel: () => void;
  onOpenSetupWizard?: () => void;
  onPasswordChanged?: () => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  store,
  availableFloors,
  hiddenRoomsCount,
  isDefaultPassword,
  onNavigateToPublic,
  onLogout,
  onExportReservationsExcel,
  onOpenSetupWizard,
  onPasswordChanged,
}) => {
  const {
    rooms,
    filteredRooms,
    regularClasses,
    reservations,
    semesters,
    activeSemester,
    selectedDate,
    setSelectedDate,
    filters,
    setFilters,
    matrixData,
    stats,
    conflictSummary,
    acknowledgedConflictIds,
    toggleAcknowledgeConflict,
    acknowledgeAllConflicts,
    systemConfig,
    updateSystemConfig,
    refreshData,
    addReservation,
    updateReservation,
    cancelReservation,
    addReservationsBatch,
    validateReservation,
    resetToSeedData,
    addRegularClass,
    updateRegularClass,
    deleteRegularClass,
    deleteAllRegularClasses,
    addSemester,
    updateSemester,
    deleteSemester,
    importTimetableBatch,
    addRoom,
    updateRoom,
    deleteRoom,
    ensureRoom,
    exportBackup,
    importBackup,
  } = store;

  // Modal states
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<Reservation | null>(null);
  const [bookingPrefill, setBookingPrefill] = useState<{
    roomId?: string;
    date?: string;
    startTime?: string;
    endTime?: string;
  }>({});
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const [isTimetableModalOpen, setIsTimetableModalOpen] = useState(false);
  const [isTimetableImportOpen, setIsTimetableImportOpen] = useState(false);
  const [isConflictInspectorOpen, setIsConflictInspectorOpen] = useState(false);
  const [isRoomManagerOpen, setIsRoomManagerOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isSettingsHubOpen, setIsSettingsHubOpen] = useState(false);
  const [isServerInfoOpen, setIsServerInfoOpen] = useState(false);
  const [isActivityLogOpen, setIsActivityLogOpen] = useState(false);
  const [isAcademicScheduleOpen, setIsAcademicScheduleOpen] = useState(false);
  const [isUserGuideOpen, setIsUserGuideOpen] = useState(false);

  // Booking triggers
  const handleOpenBookingRange = useCallback((roomId: string, startTime: string, endTime: string) => {
    setEditingReservation(null);
    setBookingPrefill({
      roomId,
      date: selectedDate,
      startTime,
      endTime,
    });
    setIsBookingModalOpen(true);
  }, [selectedDate]);

  const handleOpenDirectBooking = useCallback(() => {
    setEditingReservation(null);
    setBookingPrefill({
      roomId: filteredRooms[0]?.id || rooms[0]?.id || '',
      date: selectedDate,
      startTime: '09:00',
      endTime: '11:00',
    });
    setIsBookingModalOpen(true);
  }, [filteredRooms, rooms, selectedDate]);

  const handleSelectReservation = useCallback((res: Reservation) => {
    setSelectedReservation(res);
  }, []);

  const handleEditReservation = (res: Reservation) => {
    setEditingReservation(res);
    setIsBookingModalOpen(true);
  };

  const handleCloseBookingModal = () => {
    setIsBookingModalOpen(false);
    setEditingReservation(null);
  };

  return (
    <div className="flex flex-col h-full w-full overflow-hidden bg-[#F5F5F7]">
      {/* 1. Admin Header */}
      <header className="sticky top-0 z-40 w-full apple-glass border-b border-black/[0.06] px-6 py-2.5 flex items-center justify-between shrink-0">
        {/* Brand & Admin Badge */}
        <div className="flex items-center gap-3.5">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#0071E3] to-[#47A3FF] flex items-center justify-center text-white shadow-apple-sm shadow-blue-500/20 shrink-0">
            <Calendar className="w-4.5 h-4.5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[16px] font-semibold text-[#1D1D1F] tracking-tight">
                {systemConfig?.systemTitle || '강의실 대관 관리 시스템'}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#0071E3]/10 text-[#0071E3] flex items-center gap-1 border border-[#0071E3]/20 whitespace-nowrap">
                <ShieldCheck className="w-3 h-3 text-[#0071E3]" />
                <span>관리자 모드</span>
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

        {/* Real-time Status Stats & Admin Action Bar */}
        <div className="flex items-center gap-4">
          <div className="hidden xl:flex items-center gap-4 text-[12px] text-[#6E6E73]">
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

          {/* Admin Management Toolbar */}
          <div className="flex items-center gap-2">
            <button
              onClick={onNavigateToPublic}
              title="학생 및 일반 사용자가 열람하는 공개 강의실 조회 페이지로 이동합니다."
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-black/[0.03] text-[#1D1D1F] border border-black/[0.12] text-[12px] font-semibold shadow-apple-sm transition-all whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#6E6E73]" />
              <span>일반 조회 화면 ↗</span>
            </button>

            <button
              data-tour="web-info"
              onClick={() => setIsServerInfoOpen(true)}
              title="스마트폰, 태블릿, 다른 PC에서 접속할 수 있는 네트워크 웹 주소를 확인합니다."
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50/90 hover:bg-blue-100 text-[#0071E3] border border-blue-200/80 text-[12px] font-semibold shadow-apple-sm transition-all whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>웹 접속 안내</span>
            </button>

            <button
              data-tour="room-manager"
              onClick={() => setIsRoomManagerOpen(true)}
              title="강의실 추가, 수정 및 삭제 관리"
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] transition-colors whitespace-nowrap"
            >
              <Building2 className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>강의실 관리</span>
            </button>

            <button
              data-tour="timetable-manager"
              onClick={() => setIsTimetableModalOpen(true)}
              title="학기 정규 수업 시간표 관리 및 개별 수정"
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>시간표 관리</span>
            </button>

            <button
              data-tour="academic-schedule"
              onClick={() => setIsAcademicScheduleOpen(true)}
              title="중간·기말고사 기간, 학부 수업 숨김 및 보강주간 요일 대체(시간표 옮김) 관리"
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] transition-colors whitespace-nowrap"
            >
              <CalendarRange className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>학사·보강 설정</span>
            </button>

            <button
              data-tour="activity-log"
              onClick={() => setIsActivityLogOpen(true)}
              title="대관 승인·수정·취소, 강의실, 시간표 및 접속 IP 등 모든 작업 감사 로그 열람"
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] transition-colors whitespace-nowrap"
            >
              <History className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>작업 로그</span>
            </button>

            <button
              onClick={() => setIsUserGuideOpen(true)}
              title="화면 위에서 직접 따라 해보는 인터랙티브 관리자 가이드 시작"
              className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#0071E3] bg-blue-50/70 hover:bg-blue-100 border border-blue-200/70 transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-3.5 h-3.5 text-[#0071E3]" />
              <span>사용 가이드</span>
            </button>

            <button
              data-tour="settings"
              onClick={() => setIsSettingsHubOpen(true)}
              title="대관 시스템 설정, 데이터 백업 및 복원, 보안 설정"
              className="apple-pressable p-2 rounded-xl text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.06] transition-colors relative"
            >
              <Settings className="w-4 h-4" />
            </button>

            <button
              onClick={onLogout}
              title="관리자 세션을 종료하고 로그아웃합니다."
              className="apple-pressable p-2 rounded-xl text-[#86868B] hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* 2. Admin Control Panel (With Conflict alarms & Direct booking button) */}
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
          conflictSummary={conflictSummary}
          onOpenConflictInspector={() => setIsConflictInspectorOpen(true)}
          onOpenNewBooking={handleOpenDirectBooking}
        />
      </div>

      {/* 3. 2D Sticky Freeze Time Table Matrix (Interactive Admin Mode) */}
      <div data-tour="matrix-area" className="flex-1 min-h-0 w-full overflow-hidden flex flex-col">
        <TimeTableMatrix
          rooms={filteredRooms}
          matrixData={matrixData}
          selectedDate={selectedDate}
          isAdmin={true}
          onSelectReservation={handleSelectReservation}
          onOpenBookingRange={handleOpenBookingRange}
        />
      </div>

      {/* 4. Admin Modals */}
      <BookingModal
        isOpen={isBookingModalOpen}
        onClose={handleCloseBookingModal}
        initialRoomId={bookingPrefill.roomId}
        initialDate={bookingPrefill.date || selectedDate}
        initialStartTime={bookingPrefill.startTime}
        initialEndTime={bookingPrefill.endTime}
        rooms={rooms}
        editingReservation={editingReservation}
        onAddReservation={addReservation}
        onUpdateReservation={updateReservation}
        onAddReservationsBatch={addReservationsBatch}
        onEnsureRoom={ensureRoom}
        onUpdateRoom={updateRoom}
        validateReservation={validateReservation}
      />

      <BookingDetailModal
        isOpen={Boolean(selectedReservation)}
        reservation={selectedReservation}
        rooms={rooms}
        regularClasses={regularClasses}
        onClose={() => setSelectedReservation(null)}
        onCancelReservation={cancelReservation}
        onEditReservation={handleEditReservation}
        isAdmin={true}
      />

      <TimetableManagerModal
        isOpen={isTimetableModalOpen}
        onClose={() => setIsTimetableModalOpen(false)}
        rooms={rooms}
        regularClasses={regularClasses}
        onAddClass={addRegularClass}
        onUpdateClass={updateRegularClass}
        onDeleteClass={deleteRegularClass}
        onDeleteAllClasses={deleteAllRegularClasses}
        onOpenTimetableImport={() => {
          setIsTimetableModalOpen(false);
          setIsTimetableImportOpen(true);
        }}
      />

      <TimetableImportModal
        isOpen={isTimetableImportOpen}
        onClose={() => setIsTimetableImportOpen(false)}
        existingRooms={rooms}
        onImportTimetableBatch={importTimetableBatch}
      />

      <RoomManagerModal
        isOpen={isRoomManagerOpen}
        onClose={() => setIsRoomManagerOpen(false)}
        rooms={rooms}
        onAddRoom={addRoom}
        onUpdateRoom={updateRoom}
        onDeleteRoom={deleteRoom}
      />

      <ConflictInspectorModal
        isOpen={isConflictInspectorOpen}
        onClose={() => setIsConflictInspectorOpen(false)}
        selectedDate={selectedDate}
        activeSemester={activeSemester}
        conflictSummary={conflictSummary}
        onSelectReservation={res => {
          setIsConflictInspectorOpen(false);
          setSelectedReservation(res);
        }}
        onToggleAcknowledge={toggleAcknowledgeConflict}
        onAcknowledgeAll={acknowledgeAllConflicts}
        onDateChange={setSelectedDate}
      />

      <AcademicScheduleModal
        isOpen={isAcademicScheduleOpen}
        onClose={() => setIsAcademicScheduleOpen(false)}
        semesters={store.semesters}
        activeSemester={store.activeSemester}
        onUpdateSemester={store.updateSemester}
      />

      <BackupModal
        isOpen={isBackupModalOpen}
        onClose={() => setIsBackupModalOpen(false)}
        onExportBackup={exportBackup}
        onImportBackup={importBackup}
        roomsCount={rooms.length}
        classesCount={regularClasses.length}
        reservationsCount={reservations.length}
        onExportReservationsExcel={onExportReservationsExcel}
      />

      <SecuritySettingsModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
        isDefaultPassword={isDefaultPassword}
        onPasswordChanged={onPasswordChanged || refreshData}
        onLockScreen={onLogout}
      />

      <SettingsHubModal
        isOpen={isSettingsHubOpen}
        onClose={() => setIsSettingsHubOpen(false)}
        systemConfig={systemConfig}
        onUpdateSystemConfig={updateSystemConfig}
        onExportReservationsExcel={onExportReservationsExcel}
        onExportBackup={exportBackup}
        onImportBackup={importBackup}
        onResetToSeedData={resetToSeedData}
        existingRooms={rooms}
        onImportTimetableBatch={importTimetableBatch}
        isDefaultPassword={isDefaultPassword}
        onPasswordChanged={onPasswordChanged || refreshData}
        onLockScreen={onLogout}
        roomsCount={rooms.length}
        classesCount={regularClasses.length}
        reservationsCount={reservations.length}
        serverInfo={store.serverInfo}
      />

      {/* 5. Server Information & Web Access Guide Modal */}
      <ServerInfoModal
        isOpen={isServerInfoOpen}
        onClose={() => setIsServerInfoOpen(false)}
        serverInfo={store.serverInfo}
      />

      {/* 6. Activity & Audit Logs Modal */}
      <ActivityLogModal
        isOpen={isActivityLogOpen}
        onClose={() => setIsActivityLogOpen(false)}
      />

      {/* 7. Interactive Spotlight Admin Guide Tour */}
      <AdminGuideTour
        isOpen={isUserGuideOpen}
        onClose={() => setIsUserGuideOpen(false)}
      />
    </div>
  );
};
