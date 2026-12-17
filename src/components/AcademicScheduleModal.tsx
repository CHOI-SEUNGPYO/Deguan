import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Calendar,
  CalendarRange,
  GraduationCap,
  Clock,
  ArrowRight,
  Plus,
  Trash2,
  Check,
  AlertCircle,
  Sparkles,
  Info,
  Layers,
} from 'lucide-react';
import { Semester } from '../types/reservation';
import { getDayOfWeekFromDate } from '../utils/dateTime';

interface AcademicScheduleModalProps {
  isOpen: boolean;
  onClose: () => void;
  semesters: Semester[];
  activeSemester: Semester | null;
  onUpdateSemester: (id: string, partial: Partial<Semester>) => boolean;
}

const WEEKDAY_NAMES = ['월', '화', '수', '목', '금', '토'] as const;

export const AcademicScheduleModal: React.FC<AcademicScheduleModalProps> = ({
  isOpen,
  onClose,
  semesters,
  activeSemester,
  onUpdateSemester,
}) => {
  const currentSemester = activeSemester || semesters[0];
  const [selectedSemesterId, setSelectedSemesterId] = useState<string>(currentSemester?.id || '');

  const sem = semesters.find(s => s.id === selectedSemesterId) || currentSemester;

  // Form states
  const [semesterName, setSemesterName] = useState<string>('');
  const [semesterStartDate, setSemesterStartDate] = useState<string>('');
  const [semesterEndDate, setSemesterEndDate] = useState<string>('');
  const [midtermStart, setMidtermStart] = useState<string>('');
  const [midtermEnd, setMidtermEnd] = useState<string>('');
  const [finalStart, setFinalStart] = useState<string>('');
  const [finalEnd, setFinalEnd] = useState<string>('');
  const [makeupStart, setMakeupStart] = useState<string>('');
  const [makeupEnd, setMakeupEnd] = useState<string>('');
  const [dateOverrides, setDateOverrides] = useState<Record<string, string>>({});

  // Add override form state
  const [newOverrideDate, setNewOverrideDate] = useState<string>('');
  const [newOverrideDay, setNewOverrideDay] = useState<string>('월');

  useEffect(() => {
    if (sem) {
      setSelectedSemesterId(sem.id);
      setSemesterName(sem.name || '');
      setSemesterStartDate(sem.startDate || '');
      setSemesterEndDate(sem.endDate || '');
      setMidtermStart(sem.midtermStartDate || '');
      setMidtermEnd(sem.midtermEndDate || '');
      setFinalStart(sem.finalStartDate || '');
      setFinalEnd(sem.finalEndDate || '');
      setMakeupStart(sem.makeupStartDate || '');
      setMakeupEnd(sem.makeupEndDate || '');
      setDateOverrides(sem.dateOverrides || {});
    }
  }, [sem?.id, isOpen]);

  const handleAddOverride = () => {
    if (!newOverrideDate) {
      alert('대체할 날짜를 선택해주세요.');
      return;
    }
    setDateOverrides(prev => ({
      ...prev,
      [newOverrideDate]: newOverrideDay,
    }));
    setNewOverrideDate('');
  };

  const handleRemoveOverride = (date: string) => {
    setDateOverrides(prev => {
      const next = { ...prev };
      delete next[date];
      return next;
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sem) return;

    if (!semesterStartDate || !semesterEndDate) {
      alert('학기 시작일과 종료일을 모두 입력해주세요.');
      return;
    }
    if (semesterStartDate > semesterEndDate) {
      alert('학기 종료일은 시작일 이후여야 합니다.');
      return;
    }

    onUpdateSemester(sem.id, {
      name: semesterName.trim() || sem.name,
      startDate: semesterStartDate,
      endDate: semesterEndDate,
      midtermStartDate: midtermStart.trim() || undefined,
      midtermEndDate: midtermEnd.trim() || undefined,
      finalStartDate: finalStart.trim() || undefined,
      finalEndDate: finalEnd.trim() || undefined,
      makeupStartDate: makeupStart.trim() || undefined,
      makeupEndDate: makeupEnd.trim() || undefined,
      dateOverrides,
    });

    onClose();
  };

  const overrideEntries = Object.entries(dateOverrides).sort(([a], [b]) => a.localeCompare(b));

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="academic-schedule-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
        >
          {/* Backdrop Scrim */}
          <div onClick={onClose} className="fixed inset-0 bg-black/40 backdrop-blur-xs" />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.16 }}
            className="relative w-full max-w-3xl bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col max-h-[90vh] z-10"
          >
            {/* Top Header */}
            <div className="px-6 py-4 border-b border-black/[0.06] bg-[#F9F9FB] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center">
                  <CalendarRange className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-[#1D1D1F] tracking-tight">
                    학사 일정 및 시험·보강주간 설정
                  </h2>
                  <p className="text-[11.5px] text-[#86868B]">
                    중간·기말고사 기간 설정, 학부 수업 숨김 및 보강주간 요일 대체(시간표 옮김) 관리
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="apple-pressable p-1.5 rounded-full hover:bg-black/5 text-[#86868B] hover:text-[#1D1D1F] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Semester Selection Tab */}
            {semesters.length > 1 && (
              <div className="px-6 py-2.5 bg-[#F5F5F7] border-b border-black/[0.06] flex items-center gap-2 overflow-x-auto">
                <span className="text-[12px] font-semibold text-[#86868B] shrink-0">대상 학기:</span>
                {semesters.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedSemesterId(s.id)}
                    className={`apple-pressable px-3 py-1 rounded-xl text-[12px] font-semibold transition-all ${
                      s.id === selectedSemesterId
                        ? 'bg-[#0071E3] text-white shadow-apple-sm'
                        : 'bg-white text-[#1D1D1F] border border-black/[0.08] hover:bg-black/[0.02]'
                    }`}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            )}

            {/* Main Form Body */}
            <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Semester Basic Info & Period Editor */}
              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200/80 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
                  <div className="text-[12px] leading-relaxed text-[#1D1D1F]">
                    <span className="font-bold text-[#0071E3]">학기 정규 운영 기간 설정</span>
                    <div className="text-[#6E6E73] text-[11.5px] mt-0.5">
                      개강일과 종강일을 설정하면 해당 기간 동안 정규 시간표가 표시되며, 기간 외 날짜는 방학으로 분류됩니다.
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">학기 명칭</label>
                    <input
                      type="text"
                      value={semesterName}
                      onChange={e => setSemesterName(e.target.value)}
                      placeholder="예: 2026학년도 2학기"
                      className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] font-medium outline-none focus:border-[#0071E3] focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">개강일 (시작일)</label>
                    <input
                      type="date"
                      value={semesterStartDate}
                      onChange={e => setSemesterStartDate(e.target.value)}
                      required
                      className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-[#0071E3] focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">종강일 (종료일)</label>
                    <input
                      type="date"
                      value={semesterEndDate}
                      onChange={e => setSemesterEndDate(e.target.value)}
                      required
                      className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-[#0071E3] focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 1: Exam Periods */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 pb-1 border-b border-black/[0.06]">
                  <GraduationCap className="w-4 h-4 text-purple-600" />
                  <h3 className="text-[14px] font-bold text-[#1D1D1F]">
                    정규 시험 기간 (중간고사 / 기말고사)
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Midterm Exam */}
                  <div className="p-4 rounded-2xl border border-purple-200/70 bg-purple-50/20 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-bold text-purple-900 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-purple-600" />
                        중간고사 기간
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 font-semibold">
                        학부 수업 숨김
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">시작일</label>
                        <input
                          type="date"
                          value={midtermStart}
                          onChange={e => setMidtermStart(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">종료일</label>
                        <input
                          type="date"
                          value={midtermEnd}
                          onChange={e => setMidtermEnd(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
                        />
                      </div>
                    </div>

                    <div className="text-[11px] text-purple-800/80 bg-purple-100/50 p-2 rounded-xl leading-relaxed">
                      💡 <strong>학부 수업 미표시</strong>: 중간고사 주간에는 학부 수업이 열리지 않으므로 달력에 숨겨집니다. 단, <strong>대학원 수업</strong>은 정상 진행되므로 달력에 유지됩니다.
                    </div>
                  </div>

                  {/* Final Exam */}
                  <div className="p-4 rounded-2xl border border-purple-200/70 bg-purple-50/20 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[13px] font-bold text-purple-900 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-purple-600" />
                        기말고사 기간
                      </span>
                      <span className="text-[11px] px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 font-semibold">
                        학부 수업 숨김
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">시작일</label>
                        <input
                          type="date"
                          value={finalStart}
                          onChange={e => setFinalStart(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">종료일</label>
                        <input
                          type="date"
                          value={finalEnd}
                          onChange={e => setFinalEnd(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-purple-600 focus:ring-2 focus:ring-purple-200"
                        />
                      </div>
                    </div>

                    <div className="text-[11px] text-purple-800/80 bg-purple-100/50 p-2 rounded-xl leading-relaxed">
                      💡 <strong>시험 대관 강조</strong>: 시험 기간에 등록된 대관은 보라색 시험 테마로 강조되며 시험 대관 배지가 부착됩니다.
                    </div>
                  </div>
                </div>
              </div>

              {/* SECTION 2: Make-up Week & Schedule Shift (시간표 옮김) */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between pb-1 border-b border-black/[0.06]">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-emerald-600" />
                    <h3 className="text-[14px] font-bold text-[#1D1D1F]">
                      보강주간 및 시간표 옮김 (요일 대체 설정)
                    </h3>
                  </div>
                  <span className="text-[11.5px] text-[#86868B]">
                    공휴일 휴강 대체 수업 지원
                  </span>
                </div>

                {/* Make-up Week Period */}
                <div className="p-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-emerald-900 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600" />
                      보강주간 (지정 주간)
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-semibold">
                      보강주간 배지 표시
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">보강 시작일</label>
                      <input
                        type="date"
                        value={makeupStart}
                        onChange={e => setMakeupStart(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#6E6E73] font-medium mb-1">보강 종료일</label>
                      <input
                        type="date"
                        value={makeupEnd}
                        onChange={e => setMakeupEnd(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-black/[0.12] bg-white text-[12.5px] outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-200"
                      />
                    </div>
                  </div>
                </div>

                {/* Schedule Shift / Date Overrides */}
                <div className="p-4 rounded-2xl border border-black/[0.08] bg-[#FBFBFD] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-[13px] font-bold text-[#1D1D1F]">
                        보강 요일 자유 대체 (시간표 옮기기)
                      </h4>
                      <p className="text-[11.5px] text-[#86868B] mt-0.5">
                        예: 보강주간 수·목·금요일에 공휴일로 빠졌던 <strong>월·화·수요일</strong> 수업 시간표를 배정하여 진행
                      </p>
                    </div>
                  </div>

                  {/* Add New Override Bar */}
                  <div className="p-3 bg-white rounded-xl border border-black/[0.08] flex items-center gap-2.5 flex-wrap">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-semibold text-[#1D1D1F]">대체할 날짜:</span>
                      <input
                        type="date"
                        value={newOverrideDate}
                        onChange={e => setNewOverrideDate(e.target.value)}
                        className="px-2.5 py-1 text-[12px] rounded-lg border border-black/[0.15] bg-[#F9F9FB] outline-none focus:border-[#0071E3]"
                      />
                    </div>

                    <ArrowRight className="w-3.5 h-3.5 text-[#86868B] shrink-0" />

                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-semibold text-[#1D1D1F]">진행할 요일 수업:</span>
                      <select
                        value={newOverrideDay}
                        onChange={e => setNewOverrideDay(e.target.value)}
                        className="px-2.5 py-1 text-[12px] font-semibold rounded-lg border border-black/[0.15] bg-[#F9F9FB] outline-none focus:border-[#0071E3]"
                      >
                        {WEEKDAY_NAMES.map(w => (
                          <option key={w} value={w}>
                            {w}요일 시간표
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddOverride}
                      className="apple-pressable ml-auto px-3 py-1 bg-[#0071E3] hover:bg-[#0077ED] text-white rounded-lg text-[12px] font-semibold shadow-apple-sm flex items-center gap-1 transition-all"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>요일 대체 추가</span>
                    </button>
                  </div>

                  {/* Current Active Overrides List */}
                  <div className="space-y-2 pt-1">
                    {overrideEntries.length === 0 ? (
                      <div className="py-6 text-center text-[12px] text-[#86868B] bg-white rounded-xl border border-dashed border-black/[0.1]">
                        현재 설정된 요일 대체 일정이 없습니다. 공휴일 보강이 필요한 날짜를 위에서 추가해주세요.
                      </div>
                    ) : (
                      overrideEntries.map(([dateStr, targetDay]) => {
                        const originalDay = getDayOfWeekFromDate(dateStr).dayName;
                        return (
                          <div
                            key={dateStr}
                            className="p-3 bg-white rounded-xl border border-black/[0.08] shadow-apple-sm flex items-center justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <div className="px-2.5 py-1 bg-gray-100 rounded-lg text-[12px] font-mono font-semibold text-[#1D1D1F]">
                                📅 {dateStr} ({originalDay}요일)
                              </div>
                              <ArrowRight className="w-4 h-4 text-[#0071E3]" />
                              <div className="px-2.5 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg text-[12px] font-bold flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                                <span>[{targetDay}요일] 정규 수업 시간표로 진행</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveOverride(dateStr)}
                              className="apple-pressable p-1.5 rounded-lg text-red-500 hover:bg-red-50 transition-colors"
                              title="이 요일 대체 삭제"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Footer Actions */}
              <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('모든 시험 기간 및 보강 요일 대체 설정을 초기화하시겠습니까?')) {
                      setMidtermStart('');
                      setMidtermEnd('');
                      setFinalStart('');
                      setFinalEnd('');
                      setMakeupStart('');
                      setMakeupEnd('');
                      setDateOverrides({});
                    }
                  }}
                  className="px-3.5 py-2 text-[12px] font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                >
                  설정 내용 비우기
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl text-[12.5px] font-medium text-[#6E6E73] hover:bg-black/[0.05] transition-colors"
                  >
                    취소
                  </button>
                  <button
                    type="submit"
                    className="apple-pressable px-5 py-2 rounded-xl text-[12.5px] font-semibold bg-[#0071E3] hover:bg-[#0077ED] text-white shadow-apple-sm flex items-center gap-1.5 transition-all"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>학사 일정 저장 및 시스템 적용</span>
                  </button>
                </div>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
