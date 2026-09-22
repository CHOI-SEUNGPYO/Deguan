import React from 'react';
import { Calendar, Plus, Building2, Layers, BookOpen, Settings, Lock, LogOut } from 'lucide-react';
import { SystemConfig } from '../types/reservation';
import { FontSizeControl } from './FontSizeControl';

interface HeaderProps {
  isAdmin: boolean;
  onOpenAdminLogin: () => void;
  onLogout: () => void;
  onOpenNewBooking: () => void;
  onOpenTimetableManager: () => void;
  onOpenRoomManager: () => void;
  onOpenSettingsHub: () => void;
  isDefaultPassword?: boolean;
  utilizationRate: number;
  todayReservationsCount: number;
  totalRoomsCount: number;
  activeSemesterName?: string;
  systemConfig?: SystemConfig;
}

export const Header: React.FC<HeaderProps> = ({
  isAdmin,
  onOpenAdminLogin,
  onLogout,
  onOpenNewBooking,
  onOpenTimetableManager,
  onOpenRoomManager,
  onOpenSettingsHub,
  isDefaultPassword,
  utilizationRate,
  todayReservationsCount,
  totalRoomsCount,
  activeSemesterName,
  systemConfig,
}) => {
  return (
    <header className="sticky top-0 z-40 w-full apple-glass border-b border-black/[0.06] px-6 py-2.5 flex items-center justify-between">
      {/* Brand & Academic Info */}
      <div className="flex items-center gap-3.5">
        <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#0071E3] to-[#47A3FF] flex items-center justify-center text-white shadow-apple-sm shadow-blue-500/20">
          <Calendar className="w-4.5 h-4.5 stroke-[2.2]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-[16px] font-semibold text-[#1D1D1F] tracking-tight">
              {systemConfig?.systemTitle || '강의실 대관 관리 시스템'}
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-black/[0.05] text-[#6E6E73]">
              {activeSemesterName || `${new Date().getFullYear()}학년도 ${(new Date().getMonth() + 1) >= 8 ? 2 : 1}학기`}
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

      {/* Real-time Status Stats */}
      <div className="flex items-center gap-5">
        <div className="hidden lg:flex items-center gap-4 text-[12px] text-[#6E6E73]">
          <div className="flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>총 <strong className="font-semibold text-[#1D1D1F]">{totalRoomsCount}개</strong> 호실</span>
          </div>
          <div className="w-px h-3 bg-black/10" />
          <div>
            당일 대관: <strong className="font-semibold text-[#1D1D1F]">{todayReservationsCount}건</strong>
          </div>
          <div className="w-px h-3 bg-black/10" />
          <div className="flex items-center gap-1.5">
            <span>가동률:</span>
            <div className="flex items-center gap-1.5">
              <div className="w-16 h-1.5 bg-black/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#0071E3] rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(utilizationRate, 100)}%` }}
                />
              </div>
              <span className="font-semibold text-[#1D1D1F] text-[11px] min-w-[28px]">{utilizationRate}%</span>
            </div>
          </div>
        </div>

        {/* Action Controls: Public Mode vs Admin Mode */}
        <div className="flex items-center gap-2">
          {/* Quick Global Font & Display Scale Adjuster */}
          <FontSizeControl />
          {!isAdmin ? (
            <>
              <span className="hidden sm:inline-flex px-2.5 py-1 rounded-xl text-[11.5px] font-medium bg-black/[0.04] text-[#6E6E73] border border-black/[0.04]">
                일반 조회 모드
              </span>
              <button
                onClick={onOpenAdminLogin}
                title="관리자 권한으로 로그인하여 강의실·시간표 수정 및 대관 관리를 수행합니다."
                className="apple-pressable flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-medium shadow-apple-sm transition-all shadow-blue-500/20"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>관리자 로그인</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onOpenRoomManager}
                title="강의실 추가, 수정 및 삭제 관리"
                className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] transition-colors"
              >
                <Building2 className="w-3.5 h-3.5 text-[#0071E3]" />
                <span>강의실 관리</span>
              </button>

              <button
                onClick={onOpenTimetableManager}
                title="학기 정규 수업 시간표 관리 및 개별 수정"
                className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#0071E3]" />
                <span>시간표 관리</span>
              </button>

              <button
                onClick={onOpenSettingsHub}
                title="대관 시스템 정보 입력, 데이터 백업, 보안, 내보내기, 엑셀 업로드 통합 설정"
                className="apple-pressable relative flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] transition-colors"
              >
                <Settings className="w-3.5 h-3.5 text-[#0071E3]" />
                <span>설정</span>
              </button>

              <button
                onClick={onOpenNewBooking}
                className="apple-pressable flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-medium shadow-apple-sm transition-all shadow-blue-500/25"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>대관 등록</span>
              </button>

              <button
                onClick={onLogout}
                title="관리자 로그아웃 (일반 조회 모드로 전환)"
                className="apple-pressable flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium text-[#6E6E73] hover:text-rose-600 bg-black/[0.04] hover:bg-rose-50 transition-colors ml-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>로그아웃</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
};
