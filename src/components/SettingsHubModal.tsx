import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Settings,
  Building2,
  FileSpreadsheet,
  Download,
  Database,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Lock,
  RotateCcw,
  Sparkles,
  Calendar,
  Layers,
  Phone,
  FileJson,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SystemConfig, Room, RoomInput, RegularClassInput, Semester, ServerInfo } from '../types/reservation';
import { NetworkSecuritySection } from './NetworkSecuritySection';
import { parseTimetableExcel, ParsedTimetableResult } from '../utils/timetableExcelParser';
import { getDefaultSemester } from '../hooks/useReservationStore';
import { apiChangePassword, apiLogout, apiCheckAuth } from '../services/api';
import {
  getSavedFontScale,
  applyFontScale,
  FONT_SCALE_PRESETS,
  DEFAULT_FONT_SCALE,
  MIN_FONT_SCALE,
  MAX_FONT_SCALE,
  FONT_SCALE_STEP,
} from '../utils/fontScale';

export type SettingsTabId = 'general' | 'export' | 'import' | 'backup' | 'security';

interface SettingsHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: SettingsTabId;
  systemConfig: SystemConfig;
  onUpdateSystemConfig: (updates: Partial<SystemConfig>) => Promise<boolean | void>;
  onExportReservationsExcel?: () => void;
  onExportBackup: () => any;
  onImportBackup: (data: any) => boolean;
  onResetToSeedData?: () => void;
  existingRooms: Room[];
  onImportTimetableBatch?: (
    semester: Semester,
    classInputs: RegularClassInput[],
    options: {
      autoCreateRooms?: boolean;
      newRooms?: RoomInput[];
      replaceExisting?: boolean;
    }
  ) => { importedClassCount: number; createdRoomCount: number };
  isDefaultPassword?: boolean;
  onPasswordChanged?: () => void;
  onLockScreen: () => void;
  roomsCount: number;
  classesCount: number;
  reservationsCount: number;
  serverInfo?: ServerInfo | null;
}

export const SettingsHubModal: React.FC<SettingsHubModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'general',
  systemConfig,
  onUpdateSystemConfig,
  onExportReservationsExcel,
  onExportBackup,
  onImportBackup,
  onResetToSeedData,
  existingRooms,
  onImportTimetableBatch,
  isDefaultPassword,
  onPasswordChanged,
  onLockScreen,
  roomsCount,
  classesCount,
  reservationsCount,
  serverInfo,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);

  // 1. General System Info State
  const [titleInput, setTitleInput] = useState(systemConfig.systemTitle || '강의실 대관 관리 시스템');
  const [subtitleInput, setSubtitleInput] = useState(systemConfig.subtitle || '종합 공간 매트릭스');
  const [deptInput, setDeptInput] = useState(systemConfig.department || '건축학과');
  const [contactInput, setContactInput] = useState(systemConfig.adminContact || '');
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);
  const [generalSaveSuccess, setGeneralSaveSuccess] = useState(false);
  const [currentFontScale, setCurrentFontScale] = useState<number>(getSavedFontScale);

  useEffect(() => {
    const handleScaleChanged = (e: Event) => {
      const customEvent = e as CustomEvent<number>;
      if (customEvent.detail) {
        setCurrentFontScale(customEvent.detail);
      }
    };
    window.addEventListener('deguan-font-scale-changed', handleScaleChanged);
    return () => window.removeEventListener('deguan-font-scale-changed', handleScaleChanged);
  }, []);

  // 2. Timetable Import State
  const importFileInputRef = useRef<HTMLInputElement>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParsedTimetableResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const defaultSem = getDefaultSemester();
  const [semesterName, setSemesterName] = useState(defaultSem.name);
  const [semesterId, setSemesterId] = useState(defaultSem.id);
  const [startDate, setStartDate] = useState(defaultSem.startDate);
  const [endDate, setEndDate] = useState(defaultSem.endDate);
  const [programType, setProgramType] = useState<'학부' | '대학원'>('학부');
  const [autoCreateRooms, setAutoCreateRooms] = useState(true);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [isProcessingImport, setIsProcessingImport] = useState(false);
  const [importSuccessMsg, setImportSuccessMsg] = useState<string | null>(null);

  // 3. Backup / Restore State
  const backupFileInputRef = useRef<HTMLInputElement>(null);
  const [selectedBackupData, setSelectedBackupData] = useState<any | null>(null);
  const [backupErrorMsg, setBackupErrorMsg] = useState<string | null>(null);
  const [restoreSuccessMsg, setRestoreSuccessMsg] = useState<string | null>(null);

  // 4. Security State
  const [currentIsDefaultPassword, setCurrentIsDefaultPassword] = useState<boolean>(!!isDefaultPassword);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSecurityLoading, setIsSecurityLoading] = useState(false);
  const [securityError, setSecurityError] = useState<string | null>(null);
  const [securitySuccess, setSecuritySuccess] = useState<string | null>(null);

  useEffect(() => {
    setCurrentIsDefaultPassword(!!isDefaultPassword);
  }, [isDefaultPassword]);

  useEffect(() => {
    if (isOpen) {
      apiCheckAuth().then(res => {
        if (res.isDefaultPassword !== undefined) {
          setCurrentIsDefaultPassword(res.isDefaultPassword);
        }
      }).catch(() => {});
    }
  }, [isOpen, activeTab]);

  // Handle General Info Submit
  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingGeneral(true);
    await onUpdateSystemConfig({
      systemTitle: titleInput.trim(),
      subtitle: subtitleInput.trim(),
      department: deptInput.trim(),
      adminContact: contactInput.trim(),
    });
    setIsSavingGeneral(false);
    setGeneralSaveSuccess(true);
    setTimeout(() => setGeneralSaveSuccess(false), 2000);
  };

  // Handle Timetable File Parse
  const handleImportFileSelect = async (selectedFile: File) => {
    setImportFile(selectedFile);
    setParseError(null);
    setImportSuccessMsg(null);
    try {
      const lowerName = selectedFile.name.toLowerCase();
      if (lowerName.includes('대학원') || lowerName.includes('grad') || lowerName.includes('석사') || lowerName.includes('박사')) {
        setProgramType('대학원');
      } else if (lowerName.includes('학부') || lowerName.includes('undergrad')) {
        setProgramType('학부');
      }

      const buffer = await selectedFile.arrayBuffer();
      const result = parseTimetableExcel(buffer, existingRooms);
      setParseResult(result);
      if (result.detectedSemesterName) {
        setSemesterName(result.detectedSemesterName);
        const idMatch = result.detectedSemesterName.match(/(\d{4}).*?(\d)학기/);
        if (idMatch) {
          setSemesterId(`${idMatch[1]}-${idMatch[2]}`);
        }
      }
      if (result.suggestedStartDate) setStartDate(result.suggestedStartDate);
      if (result.suggestedEndDate) setEndDate(result.suggestedEndDate);
    } catch (err: any) {
      setParseError(err.message || '엑셀 파일을 분석하는 중 오류가 발생했습니다.');
      setParseResult(null);
    }
  };

  const handleExecuteImport = () => {
    if (!parseResult || !onImportTimetableBatch) return;
    setIsProcessingImport(true);

    const targetSemester: Semester = {
      id: semesterId.trim() || `SEM_${Date.now()}`,
      name: semesterName.trim(),
      startDate,
      endDate,
      description: `${semesterName.trim()} 정규 수업 일정`,
    };

    const finalSlots = autoCreateRooms
      ? parseResult.slots
      : parseResult.slots.filter(s => !s.isNewRoom);

    const classInputs: RegularClassInput[] = finalSlots.map(s => ({
      roomId: s.targetRoomId,
      semesterId: targetSemester.id,
      day: s.day,
      startTime: s.startTime,
      endTime: s.endTime,
      courseName: s.courseName,
      courseCode: s.courseCode,
      professor: s.professor,
      programType,
    }));

    const newRooms: RoomInput[] = autoCreateRooms
      ? parseResult.unmatchedRooms.map(u => u.suggestedRoom)
      : [];

    try {
      const outcome = onImportTimetableBatch(targetSemester, classInputs, {
        autoCreateRooms,
        newRooms,
        replaceExisting,
      });

      setImportSuccessMsg(
        `성공적으로 ${outcome.importedClassCount}개의 수업이 등록되었습니다. (신규 호실 생성: ${outcome.createdRoomCount}개)`
      );
      setParseResult(null);
      setImportFile(null);
    } catch (err: any) {
      setParseError(`등록 중 오류가 발생했습니다: ${err.message}`);
    } finally {
      setIsProcessingImport(false);
    }
  };

  // Handle Backup JSON Export
  const handleDownloadBackup = () => {
    const backupData = onExportBackup();
    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const fileName = `deguan_backup_${yyyy}${mm}${dd}_${hh}${min}.json`;

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Handle Backup JSON Restore
  const handleBackupFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setBackupErrorMsg(null);
    setSelectedBackupData(null);
    setRestoreSuccessMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setBackupErrorMsg('JSON 형식(.json)의 백업 파일만 선택해주세요.');
      return;
    }

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);
        if (!parsed.rooms || !parsed.regularClasses || !parsed.reservations) {
          setBackupErrorMsg('유효한 강의실 대관 시스템 백업 파일 형식이 아닙니다.');
          return;
        }
        setSelectedBackupData(parsed);
      } catch {
        setBackupErrorMsg('JSON 파일을 분석하는 중 오류가 발생했습니다.');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!selectedBackupData) return;
    if (window.confirm('선택하신 백업 파일 데이터로 현재 시스템 전체를 복원하시겠습니까?')) {
      const success = onImportBackup(selectedBackupData);
      if (success) {
        setRestoreSuccessMsg('시스템 데이터가 성공적으로 복원되었습니다.');
        setSelectedBackupData(null);
      } else {
        setBackupErrorMsg('데이터 복원에 실패했습니다.');
      }
    }
  };

  // Handle Security Password Change
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityError(null);
    setSecuritySuccess(null);

    if (!currentPassword) {
      setSecurityError('현재 비밀번호를 입력해주세요.');
      return;
    }
    if (!newPassword || newPassword.length < 4) {
      setSecurityError('새 비밀번호는 최소 4자리 이상이어야 합니다.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError('새 비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    setIsSecurityLoading(true);
    const res = await apiChangePassword(currentPassword, newPassword);
    setIsSecurityLoading(false);

    if (res.success) {
      setSecuritySuccess('비밀번호가 성공적으로 변경되었습니다.');
      setCurrentIsDefaultPassword(res.isDefaultPassword ?? false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (onPasswordChanged) onPasswordChanged();
    } else {
      setSecurityError(res.error || '비밀번호 변경에 실패했습니다.');
    }
  };

  // Handle Lock Screen
  const handleLockNow = async () => {
    await apiLogout();
    onClose();
    onLockScreen();
  };

  const navItems: { id: SettingsTabId; label: string; icon: React.FC<{ className?: string }>; badge?: boolean }[] = [
    { id: 'general', label: '대관 시스템 정보', icon: Building2 },
    { id: 'export', label: '데이터 내보내기', icon: Download },
    { id: 'import', label: '시간표 엑셀 업로드', icon: FileSpreadsheet },
    { id: 'backup', label: '데이터 백업 및 복원', icon: Database },
    { id: 'security', label: '시스템 보안 설정', icon: ShieldCheck },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="settings-hub-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop Scrim */}
          <div
            onClick={onClose}
            className="fixed inset-0 bg-black/40"
          />

          {/* Floating Apple-Style Window */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative w-full max-w-4xl bg-white rounded-3xl shadow-apple-modal border border-black/10 text-[#1D1D1F] max-h-[88vh] flex flex-col z-10 overflow-hidden"
          >
          {/* Top Title Bar */}
          <div className="px-6 py-4 border-b border-black/[0.06] flex items-center justify-between shrink-0 bg-[#F5F5F7]/80">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-black/[0.06] flex items-center justify-center text-[#1D1D1F]">
                <Settings className="w-4 h-4 stroke-[2.2]" />
              </div>
              <div>
                <h2 className="text-[17px] font-bold tracking-tight text-[#1D1D1F]">
                  통합 시스템 설정
                </h2>
                <p className="text-[11.5px] text-[#86868B]">
                  대관 시스템 정보, 데이터 백업, 보안, 엑셀 입출력을 한곳에서 관리합니다.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="apple-pressable p-1.5 rounded-full hover:bg-black/5 text-[#86868B] hover:text-[#1D1D1F] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Main Body: 2-Column Sidebar + Content Panel */}
          <div className="flex flex-1 min-h-[460px] overflow-hidden">
            {/* Left Sidebar Navigation */}
            <div className="w-56 p-3 bg-[#FBFBFD] border-r border-black/[0.06] flex flex-col gap-1 shrink-0">
              <div className="px-3 py-1.5 text-[11px] font-semibold text-[#86868B] uppercase tracking-wider">
                설정 항목
              </div>
              {navItems.map(item => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`apple-pressable relative flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-medium transition-all text-left ${
                      isActive
                        ? 'bg-[#0071E3] text-white shadow-apple-sm font-semibold'
                        : 'text-[#1D1D1F] hover:bg-black/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-[#6E6E73]'}`} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0 ml-1.5 animate-pulse" />
                    )}
                  </button>
                );
              })}

              <div className="mt-auto pt-3 border-t border-black/[0.06] px-2 space-y-1">
                <div className="text-[11px] text-[#86868B] flex items-center justify-between">
                  <span>총 호실</span>
                  <strong className="text-[#1D1D1F] font-semibold">{roomsCount}개</strong>
                </div>
                <div className="text-[11px] text-[#86868B] flex items-center justify-between">
                  <span>정규 수업</span>
                  <strong className="text-[#1D1D1F] font-semibold">{classesCount}개</strong>
                </div>
                <div className="text-[11px] text-[#86868B] flex items-center justify-between">
                  <span>등록 대관</span>
                  <strong className="text-[#1D1D1F] font-semibold">{reservationsCount}건</strong>
                </div>
              </div>
            </div>

            {/* Right Tab Content View */}
            <div className="flex-1 p-6 overflow-y-auto bg-white">
              {/* TAB 1: General System Info */}
              {activeTab === 'general' && (
                <div className="max-w-xl space-y-6">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#1D1D1F]">
                      대관 시스템 기본 정보 설정
                    </h3>
                    <p className="text-[12px] text-[#86868B] mt-0.5">
                      건축관뿐 아니라 다른 단과대학, 건물, 기관에서도 사용할 수 있도록 명칭 및 공간 부제를 맞춤 설정합니다.
                    </p>
                  </div>

                  {/* Real-time Preview Badge */}
                  <div className="p-4 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] space-y-2">
                    <span className="text-[11px] font-bold text-[#86868B] uppercase tracking-wider">
                      상단 헤더 실시간 미리보기
                    </span>
                    <div className="flex items-center gap-3 p-3 bg-white rounded-xl border border-black/[0.05] shadow-apple-sm">
                      <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#0071E3] to-[#47A3FF] flex items-center justify-center text-white">
                        <Calendar className="w-4 h-4 stroke-[2.2]" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-[14px] font-bold text-[#1D1D1F]">
                            {titleInput || '강의실 대관 관리 시스템'}
                          </h4>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-black/[0.05] text-[#6E6E73]">
                            2026학년도 2학기
                          </span>
                        </div>
                        <p className="text-[11px] text-[#86868B] flex items-center gap-1 mt-0.5">
                          <Building2 className="w-3 h-3 text-[#0071E3]" />
                          {subtitleInput || '종합 공간 매트릭스'}
                          {deptInput && <span className="text-[#0071E3]">· {deptInput}</span>}
                        </p>
                      </div>
                    </div>
                  </div>

                  <form onSubmit={handleSaveGeneral} className="space-y-4">
                    <div>
                      <label className="block text-[12px] font-bold text-[#1D1D1F] mb-1">
                        대관 시스템 명칭
                      </label>
                      <input
                        type="text"
                        required
                        value={titleInput}
                        onChange={e => setTitleInput(e.target.value)}
                        placeholder="예: 강의실 대관 관리 시스템"
                        className="w-full px-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-bold text-[#1D1D1F] mb-1">
                        운영 공간 및 건물 부제
                      </label>
                      <input
                        type="text"
                        required
                        value={subtitleInput}
                        onChange={e => setSubtitleInput(e.target.value)}
                        placeholder="예: 인문관 종합 매트릭스 또는 공과대학 1호관 종합 매트릭스"
                        className="w-full px-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                      <span className="block text-[11px] text-[#86868B] mt-1">
                        헤더 좌측 상단에 표출되며, 대관 대상 건물이나 시설 명칭을 자유롭게 지정할 수 있습니다.
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[12px] font-bold text-[#1D1D1F] mb-1">
                          관리 부서 / 학과명
                        </label>
                        <input
                          type="text"
                          value={deptInput}
                          onChange={e => setDeptInput(e.target.value)}
                          placeholder="예: 건축학과 행정실"
                          className="w-full px-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-bold text-[#1D1D1F] mb-1">
                          관리자 연락처 (선택)
                        </label>
                        <input
                          type="text"
                          value={contactInput}
                          onChange={e => setContactInput(e.target.value)}
                          placeholder="예: 053-810-1234"
                          className="w-full px-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex items-center justify-between">
                      {generalSaveSuccess ? (
                        <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>설정이 저장되어 즉시 반영되었습니다.</span>
                        </div>
                      ) : (
                        <div />
                      )}

                      <button
                        type="submit"
                        disabled={isSavingGeneral}
                        className="apple-pressable px-5 py-2 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold shadow-apple-sm transition-all"
                      >
                        {isSavingGeneral ? '저장 중...' : '시스템 정보 저장'}
                      </button>
                    </div>
                  </form>

                  {/* Global Font & Display Scaling Setting */}
                  <div className="pt-6 border-t border-black/[0.08] space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="text-[14px] font-bold text-[#1D1D1F] flex items-center gap-1.5">
                          <span>화면 배율 및 글씨 크기 설정</span>
                          <span className="text-[12px] font-semibold text-[#0071E3] bg-blue-50 px-2 py-0.5 rounded-md border border-blue-200">
                            현재: {Math.round(currentFontScale * 100)}%
                          </span>
                        </h4>
                        <p className="text-[12px] text-[#86868B] mt-0.5">
                          모니터 해상도나 환경에 맞추어 시간표와 글씨 크기를 확대하거나 축소할 수 있습니다. (기본 권장: 95% ~ 100%)
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => applyFontScale(DEFAULT_FONT_SCALE)}
                        className="apple-pressable text-[11.5px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] bg-black/[0.04] hover:bg-black/[0.08] px-2.5 py-1 rounded-xl transition-colors shrink-0"
                      >
                        기본값 복원 (95%)
                      </button>
                    </div>

                    {/* Presets Grid */}
                    <div className="grid grid-cols-5 gap-2">
                      {FONT_SCALE_PRESETS.map(preset => {
                        const isSelected = Math.abs(preset.value - currentFontScale) < 0.02;
                        return (
                          <button
                            key={preset.value}
                            type="button"
                            onClick={() => applyFontScale(preset.value)}
                            className={`apple-pressable py-2.5 px-2 rounded-xl text-center border transition-all ${
                              isSelected
                                ? 'bg-[#0071E3] text-white border-[#0071E3] font-bold shadow-apple-sm'
                                : 'bg-[#F5F5F7] text-[#1D1D1F] border-black/[0.06] hover:bg-white hover:border-black/20 font-medium'
                            }`}
                          >
                            <div className="text-[13px]">{preset.shortLabel}</div>
                            <div className={`text-[10px] mt-0.5 ${isSelected ? 'text-blue-100' : 'text-[#86868B]'}`}>
                              {preset.label.split('(')[0].trim()}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Fine-tuning +/- buttons */}
                    <div className="flex items-center justify-between p-3 rounded-xl bg-[#F5F5F7] border border-black/[0.06] text-[12px]">
                      <span className="text-[#6E6E73] font-medium">
                        미세 조절 (5% 단위)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyFontScale(Math.max(MIN_FONT_SCALE, Math.round((currentFontScale - FONT_SCALE_STEP) * 100) / 100))}
                          disabled={currentFontScale <= MIN_FONT_SCALE}
                          className="apple-pressable px-3 py-1.5 rounded-lg bg-white border border-black/10 text-[#1D1D1F] font-semibold hover:bg-black/[0.02] disabled:opacity-30 disabled:pointer-events-none transition-all"
                        >
                          - 5% 축소
                        </button>
                        <span className="font-mono font-bold text-[#1D1D1F] min-w-[48px] text-center">
                          {Math.round(currentFontScale * 100)}%
                        </span>
                        <button
                          type="button"
                          onClick={() => applyFontScale(Math.min(MAX_FONT_SCALE, Math.round((currentFontScale + FONT_SCALE_STEP) * 100) / 100))}
                          disabled={currentFontScale >= MAX_FONT_SCALE}
                          className="apple-pressable px-3 py-1.5 rounded-lg bg-white border border-black/10 text-[#1D1D1F] font-semibold hover:bg-black/[0.02] disabled:opacity-30 disabled:pointer-events-none transition-all"
                        >
                          + 5% 확대
                        </button>
                      </div>
                    </div>

                    {/* Live Sample Badge Card Preview */}
                    <div className="p-3.5 rounded-2xl bg-white border border-black/[0.08] shadow-apple-sm space-y-2">
                      <div className="text-[11px] font-bold text-[#86868B] uppercase tracking-wider">
                        시간표 배지 미리보기
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1 text-[12px] font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-200">
                          🔒 대학원
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-[#0071E3] border border-blue-200">
                          🔒 학부
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12px] font-extrabold px-2 py-0.5 rounded-md bg-purple-600 text-white shadow-apple-sm">
                          시험
                        </span>
                        <span className="inline-flex items-center gap-1 text-[12px] font-extrabold px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-apple-sm">
                          수업
                        </span>
                        <span className="text-[12.5px] font-bold text-[#1D1D1F]">
                          건축기술과디자인 (홍길동 교수)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: Export Hub */}
              {activeTab === 'export' && (
                <div className="max-w-xl space-y-6">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#1D1D1F]">
                      대관 데이터 및 시스템 내보내기
                    </h3>
                    <p className="text-[12px] text-[#86868B] mt-0.5">
                      정규 수업을 제외한 순수 대관 관리 대장(.xlsx) 또는 시스템 전체 원본 데이터(.json)를 내보냅니다.
                    </p>
                  </div>

                  {/* Option 1: Reservation Excel Export */}
                  <div className="p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                          <FileSpreadsheet className="w-5 h-5 stroke-[2.2]" />
                        </div>
                        <div>
                          <h4 className="text-[14px] font-bold text-emerald-950">
                            대관 관리 대장 엑셀 내보내기 (.xlsx)
                          </h4>
                          <p className="text-[11.5px] text-emerald-800 mt-0.5">
                            대관 접수일시, 호실, 시간, 신청자, 목적 등 13개 컬럼의 공식 양식으로 추출합니다.
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-emerald-200/60 text-emerald-900">
                        {reservationsCount}건 대관
                      </span>
                    </div>

                    <div className="pt-1">
                      <button
                        onClick={onExportReservationsExcel}
                        className="apple-pressable w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[13px] font-semibold flex items-center justify-center gap-2 shadow-apple-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>대관 엑셀 파일 즉시 다운로드</span>
                      </button>
                    </div>
                  </div>

                  {/* Option 2: Full JSON Backup Export */}
                  <div className="p-5 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-xl bg-black/[0.08] text-[#1D1D1F] flex items-center justify-center">
                          <FileJson className="w-5 h-5 stroke-[2.2]" />
                        </div>
                        <div>
                          <h4 className="text-[14px] font-bold text-[#1D1D1F]">
                            시스템 전체 데이터 백업 (.json)
                          </h4>
                          <p className="text-[11.5px] text-[#86868B] mt-0.5">
                            전체 강의실, 학기 시간표, 대관 내역을 완전한 백업 파일로 보존합니다.
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-black/[0.05] text-[#6E6E73]">
                        전체 데이터
                      </span>
                    </div>

                    <div className="pt-1">
                      <button
                        onClick={handleDownloadBackup}
                        className="apple-pressable w-full py-2.5 rounded-xl bg-white hover:bg-black/[0.04] text-[#1D1D1F] border border-black/[0.1] text-[13px] font-semibold flex items-center justify-center gap-2 shadow-apple-sm transition-colors"
                      >
                        <Download className="w-4 h-4" />
                        <span>전체 시스템 백업 다운로드 (.json)</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Timetable Import */}
              {activeTab === 'import' && (
                <div className="max-w-xl space-y-5">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#1D1D1F]">
                      대학 공식 시간표 엑셀 업로드
                    </h3>
                    <p className="text-[12px] text-[#86868B] mt-0.5">
                      포털에서 다운로드한 공식 시간표 엑셀(.xls / .xlsx)을 일괄 파싱하여 학기 수업을 등록합니다.
                    </p>
                  </div>

                  {/* Upload Drop Zone */}
                  <input
                    type="file"
                    ref={importFileInputRef}
                    accept=".xls,.xlsx"
                    onChange={e => {
                      const f = e.target.files?.[0];
                      if (f) handleImportFileSelect(f);
                    }}
                    className="hidden"
                  />

                  <div
                    onClick={() => importFileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-all ${
                      importFile
                        ? 'border-[#0071E3] bg-blue-50/30'
                        : 'border-black/15 hover:border-[#0071E3]/50 hover:bg-black/[0.01]'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center text-[#0071E3] mb-2 shadow-apple-sm">
                      <Upload className="w-6 h-6 stroke-[2.2]" />
                    </div>
                    {importFile ? (
                      <div>
                        <p className="text-[13.5px] font-bold text-[#1D1D1F]">{importFile.name}</p>
                        <p className="text-[11.5px] text-[#0071E3] mt-0.5 font-medium">클릭하여 다른 파일 선택</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-[13.5px] font-bold text-[#1D1D1F]">시간표 엑셀 파일 클릭하여 업로드</p>
                        <p className="text-[11.5px] text-[#86868B] mt-0.5">지원 형식: .xls (HTML/BIFF8), .xlsx</p>
                      </div>
                    )}
                  </div>

                  {/* Parse Results Preview */}
                  {parseResult && (
                    <div className="p-4 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-bold text-[#1D1D1F]">
                          파싱 결과 요약
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#0071E3]/10 text-[#0071E3]">
                          수업 {parseResult.slots.length}개 추출
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-[12px]">
                        <div>
                          <label className="block text-[11px] text-[#86868B] mb-0.5">학기 명칭</label>
                          <input
                            type="text"
                            value={semesterName}
                            onChange={e => setSemesterName(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-black/[0.08]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#86868B] mb-0.5">학기 ID</label>
                          <input
                            type="text"
                            value={semesterId}
                            onChange={e => setSemesterId(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-black/[0.08]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-[12px]">
                        <div>
                          <label className="block text-[11px] text-[#86868B] mb-0.5">시작일</label>
                          <input
                            type="date"
                            value={startDate}
                            onChange={e => setStartDate(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-black/[0.08]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] text-[#86868B] mb-0.5">종료일</label>
                          <input
                            type="date"
                            value={endDate}
                            onChange={e => setEndDate(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-white rounded-lg border border-black/[0.08]"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-4 pt-1">
                        <label className="flex items-center gap-1.5 text-[12px] text-[#1D1D1F] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={autoCreateRooms}
                            onChange={e => setAutoCreateRooms(e.target.checked)}
                            className="rounded text-[#0071E3]"
                          />
                          <span>미등록 호실 자동 생성</span>
                        </label>
                        <label className="flex items-center gap-1.5 text-[12px] text-[#1D1D1F] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={replaceExisting}
                            onChange={e => setReplaceExisting(e.target.checked)}
                            className="rounded text-[#0071E3]"
                          />
                          <span>기존 학기 시간표 덮어쓰기</span>
                        </label>
                      </div>

                      <button
                        onClick={handleExecuteImport}
                        disabled={isProcessingImport}
                        className="apple-pressable w-full py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold flex items-center justify-center gap-2 shadow-apple-sm transition-colors"
                      >
                        {isProcessingImport ? '일괄 등록 중...' : '시간표 데이터 일괄 등록 실행'}
                      </button>
                    </div>
                  )}

                  {importSuccessMsg && (
                    <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-[12px] flex items-center gap-2 border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>{importSuccessMsg}</span>
                    </div>
                  )}

                  {parseError && (
                    <div className="p-3 rounded-xl bg-red-50 text-red-800 text-[12px] flex items-center gap-2 border border-red-200">
                      <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                      <span>{parseError}</span>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 4: Backup & Restore */}
              {activeTab === 'backup' && (
                <div className="max-w-xl space-y-6">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#1D1D1F]">
                      데이터 백업 및 시스템 복원
                    </h3>
                    <p className="text-[12px] text-[#86868B] mt-0.5">
                      PC 교체, 포맷 또는 시스템 장애 대비를 위해 백업 파일을 업로드하여 데이터를 복원할 수 있습니다.
                    </p>
                  </div>

                  {/* Restore from JSON Card */}
                  <div className="p-5 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] space-y-4">
                    <h4 className="text-[14px] font-bold text-[#1D1D1F]">
                      백업 파일에서 데이터 복원 (.json)
                    </h4>
                    <input
                      type="file"
                      ref={backupFileInputRef}
                      accept=".json"
                      onChange={handleBackupFileChange}
                      className="hidden"
                    />

                    <button
                      onClick={() => backupFileInputRef.current?.click()}
                      className="apple-pressable w-full py-3 rounded-xl bg-white border border-black/[0.1] text-[13px] font-semibold flex items-center justify-center gap-2 text-[#1D1D1F] hover:bg-black/[0.03] transition-colors"
                    >
                      <Upload className="w-4 h-4" />
                      <span>복원할 백업 파일 (.json) 선택하기</span>
                    </button>

                    {selectedBackupData && (
                      <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl space-y-2">
                        <p className="text-[12px] font-semibold text-blue-900">
                          백업 파일 인식 완료 (호실 {selectedBackupData.rooms?.length}개 / 수업 {selectedBackupData.regularClasses?.length}개 / 대관 {selectedBackupData.reservations?.length}건)
                        </p>
                        <button
                          onClick={handleConfirmRestore}
                          className="apple-pressable w-full py-2 rounded-lg bg-[#0071E3] text-white text-[12.5px] font-semibold shadow-apple-sm"
                        >
                          위 데이터로 시스템 복원 실행
                        </button>
                      </div>
                    )}

                    {restoreSuccessMsg && (
                      <div className="p-3 bg-emerald-50 text-emerald-800 text-[12px] rounded-xl flex items-center gap-2 border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{restoreSuccessMsg}</span>
                      </div>
                    )}

                    {backupErrorMsg && (
                      <div className="p-3 bg-red-50 text-red-800 text-[12px] rounded-xl flex items-center gap-2 border border-red-200">
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                        <span>{backupErrorMsg}</span>
                      </div>
                    )}
                  </div>

                  {/* Danger Zone: Factory Reset */}
                  {onResetToSeedData && (
                    <div className="p-5 rounded-2xl bg-red-50/60 border border-red-200/70 space-y-2">
                      <h4 className="text-[13px] font-bold text-red-950 flex items-center gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-red-600" />
                        <span>데이터 초기화 (Factory Reset)</span>
                      </h4>
                      <p className="text-[11.5px] text-red-800 leading-relaxed">
                        모든 대관 내역을 지우고 초기 시드 상태로 시스템을 리셋합니다. 복구할 수 없으므로 주의하십시오.
                      </p>
                      <button
                        onClick={() => {
                          if (window.confirm('정말로 모든 대관 내역을 초기화하고 초기 상태로 되돌리시겠습니까?')) {
                            onResetToSeedData();
                          }
                        }}
                        className="apple-pressable px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-[12px] font-semibold shadow-apple-sm transition-colors"
                      >
                        초기 데이터로 시스템 리셋
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 5: Security Settings */}
              {activeTab === 'security' && (
                <div className="max-w-xl space-y-6">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#1D1D1F]">
                      시스템 보안 및 비밀번호 설정
                    </h3>
                    <p className="text-[12px] text-[#86868B] mt-0.5">
                      학교 내부 와이파이망 등에서 인가된 관리자만 접근할 수 있도록 비밀번호를 변경하거나 화면을 즉시 잠급니다.
                    </p>
                  </div>

                  <form onSubmit={handlePasswordSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[12px] font-bold text-[#1D1D1F] mb-1">
                        현재 비밀번호
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={e => setCurrentPassword(e.target.value)}
                        placeholder="현재 비밀번호 입력"
                        className="w-full px-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-bold text-[#1D1D1F] mb-1">
                        새 비밀번호 (최소 4자리)
                      </label>
                      <input
                        type="password"
                        required
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                        placeholder="새 비밀번호 입력"
                        className="w-full px-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-bold text-[#1D1D1F] mb-1">
                        새 비밀번호 확인
                      </label>
                      <input
                        type="password"
                        required
                        value={confirmPassword}
                        onChange={e => setConfirmPassword(e.target.value)}
                        placeholder="새 비밀번호 재입력"
                        className="w-full px-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                    </div>

                    {securityError && (
                      <div className="p-3 bg-red-50 text-red-800 text-[12px] rounded-xl flex items-center gap-2 border border-red-200">
                        <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                        <span>{securityError}</span>
                      </div>
                    )}

                    {securitySuccess && (
                      <div className="p-3 bg-emerald-50 text-emerald-800 text-[12px] rounded-xl flex items-center gap-2 border border-emerald-200">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>{securitySuccess}</span>
                      </div>
                    )}

                    <div className="pt-2 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={handleLockNow}
                        className="apple-pressable px-4 py-2 rounded-xl bg-black/[0.05] hover:bg-black/[0.08] text-[#1D1D1F] text-[12px] font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>즉시 화면 잠금</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isSecurityLoading}
                        className="apple-pressable px-5 py-2 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold shadow-apple-sm transition-all"
                      >
                        {isSecurityLoading ? '변경 중...' : '비밀번호 변경'}
                      </button>
                    </div>
                  </form>

                  {/* Network Access Control (IP Allowlist) */}
                  <NetworkSecuritySection
                    systemConfig={systemConfig}
                    serverInfo={serverInfo}
                    isOpen={isOpen}
                    onUpdateSystemConfig={onUpdateSystemConfig}
                  />
                </div>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  );
};
