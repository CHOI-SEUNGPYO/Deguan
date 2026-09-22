import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Calendar,
  Layers,
  Sparkles,
  ArrowRight,
  Info,
  GraduationCap,
} from 'lucide-react';
import { Room, RoomInput, RegularClassInput, Semester } from '../types/reservation';
import { parseTimetableExcel, ParsedTimetableResult } from '../utils/timetableExcelParser';
import { getDefaultSemester } from '../hooks/useReservationStore';

interface TimetableImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingRooms: Room[];
  onImportTimetableBatch: (
    semester: Semester,
    classInputs: RegularClassInput[],
    options: {
      autoCreateRooms?: boolean;
      newRooms?: RoomInput[];
      replaceExisting?: boolean;
    }
  ) => { importedClassCount: number; createdRoomCount: number };
}

export const TimetableImportModal: React.FC<TimetableImportModalProps> = ({
  isOpen,
  onClose,
  existingRooms,
  onImportTimetableBatch,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [parseResult, setParseResult] = useState<ParsedTimetableResult | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Form Fields
  const defaultSem = getDefaultSemester();
  const [semesterName, setSemesterName] = useState(defaultSem.name);
  const [semesterId, setSemesterId] = useState(defaultSem.id);
  const [startDate, setStartDate] = useState(defaultSem.startDate);
  const [endDate, setEndDate] = useState(defaultSem.endDate);
  const [programType, setProgramType] = useState<'학부' | '대학원'>('학부');
  const [autoCreateRooms, setAutoCreateRooms] = useState(true);
  const [replaceExisting, setReplaceExisting] = useState(false); // Default to false (Merge & Append)
  const [isProcessing, setIsProcessing] = useState(false);

  const handleFile = async (selectedFile: File) => {
    setFile(selectedFile);
    setParseError(null);
    try {
      // Auto-detect programType from filename
      const lowerName = selectedFile.name.toLowerCase();
      if (lowerName.includes('대학원') || lowerName.includes('grad') || lowerName.includes('석사') || lowerName.includes('박사')) {
        setProgramType('대학원');
      } else if (lowerName.includes('학부') || lowerName.includes('undergrad')) {
        setProgramType('학부');
      }

      const buffer = await selectedFile.arrayBuffer();
      const result = parseTimetableExcel(buffer, existingRooms);
      setParseResult(result);
      setSemesterName(result.detectedSemesterName);
      setStartDate(result.suggestedStartDate);
      setEndDate(result.suggestedEndDate);

      // Auto-detect from detected title if not determined by filename
      if (!lowerName.includes('대학원') && !lowerName.includes('학부')) {
        if (result.detectedSemesterName.includes('대학원')) {
          setProgramType('대학원');
        }
      }

      // Generate semester ID dynamically from detected name (e.g. 2026-2, 2027-1)
      const idMatch = result.detectedSemesterName.match(/(\d{4}).*?(\d)학기/);
      if (idMatch) {
        setSemesterId(`${idMatch[1]}-${idMatch[2]}`);
      } else {
        const is2nd = result.detectedSemesterName.includes('2학기');
        const yearMatch = result.detectedSemesterName.match(/(\d{4})/);
        const y = yearMatch ? yearMatch[1] : new Date().getFullYear();
        setSemesterId(`${y}-${is2nd ? 2 : 1}`);
      }
    } catch (err: any) {
      console.error(err);
      setParseError(err.message || '엑셀 파일 파싱 중 오류가 발생했습니다.');
      setParseResult(null);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleConfirmImport = () => {
    if (!parseResult) return;
    setIsProcessing(true);

    try {
      const semester: Semester = {
        id: semesterId.trim() || `SEM_${Date.now()}`,
        name: semesterName.trim(),
        startDate,
        endDate,
        description: `${semesterName.trim()} 정규 수업 시간표`,
      };

      // Filter slots depending on autoCreateRooms
      const finalSlots = autoCreateRooms
        ? parseResult.slots
        : parseResult.slots.filter(s => !s.isNewRoom);

      const classInputs: RegularClassInput[] = finalSlots.map(s => ({
        roomId: s.targetRoomId,
        semesterId: semester.id,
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

      onImportTimetableBatch(semester, classInputs, {
        autoCreateRooms,
        newRooms,
        replaceExisting,
      });

      onClose();
    } catch (err: any) {
      setParseError(err.message || '시간표 등록 중 오류가 발생했습니다.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="timetable-import-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <div
            onClick={onClose}
            className="fixed inset-0 bg-black/40"
          />

          {/* Modal Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative w-full max-w-2xl bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col max-h-[88vh] z-10"
          >
          {/* Header */}
          <div className="px-6 pt-5 pb-4 border-b border-black/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-blue-50 text-[#0071E3]">
                <FileSpreadsheet className="w-5 h-5" />
              </span>
              <div>
                <h2 className="text-[17px] font-semibold text-[#1D1D1F] tracking-tight">
                  학기별 시간표 엑셀 일괄 등록
                </h2>
                <p className="text-[12px] text-[#6E6E73] mt-0.5">
                  대학 공식 시간표 엑셀 파일(.xls / .xlsx)을 업로드하여 학기 시간표를 자동으로 등록합니다.
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="apple-pressable p-2 rounded-full hover:bg-black/[0.05] text-[#86868B] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* File Upload Dropzone */}
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
              className={`p-6 rounded-2xl border-2 border-dashed text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[#0071E3] bg-blue-50/50 scale-[0.99]'
                  : file
                  ? 'border-emerald-500/40 bg-emerald-50/30'
                  : 'border-black/15 hover:border-[#0071E3]/50 hover:bg-black/[0.01]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xls,.xlsx"
                className="hidden"
                onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
              />
              <div className="flex flex-col items-center justify-center">
                {file ? (
                  <>
                    <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mb-2 shadow-apple-sm">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <span className="text-[14px] font-semibold text-[#1D1D1F]">
                      {file.name}
                    </span>
                    <span className="text-[12px] text-[#6E6E73] mt-0.5">
                      {(file.size / 1024).toFixed(1)} KB · 파일 교체하려면 클릭하거나 드래그
                    </span>
                  </>
                ) : (
                  <>
                    <div className="w-11 h-11 rounded-2xl bg-black/[0.04] text-[#0071E3] flex items-center justify-center mb-2">
                      <Upload className="w-6 h-6" />
                    </div>
                    <span className="text-[14px] font-semibold text-[#1D1D1F]">
                      시간표 엑셀 파일 선택 또는 드래그 앤 드롭
                    </span>
                    <span className="text-[12px] text-[#86868B] mt-0.5">
                      지원 형식: 대학 공식 시간표 엑셀 파일 (.xls, .xlsx)
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Parse Error Banner */}
            {parseError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-[13px]">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}

            {/* Semester & Date Configuration Form */}
            {parseResult && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="p-4 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] space-y-3">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-[#1D1D1F]">
                    <Sparkles className="w-4 h-4 text-[#0071E3]" />
                    <span>학기 정보 및 운영 기간 설정</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11.5px] font-medium text-[#6E6E73] block mb-1">
                        학기 명칭
                      </label>
                      <input
                        type="text"
                        value={semesterName}
                        onChange={e => setSemesterName(e.target.value)}
                        className="w-full px-3 py-1.5 text-[13px] bg-white rounded-xl border border-black/10 focus:border-[#0071E3] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11.5px] font-medium text-[#6E6E73] block mb-1">
                        학기 식별 코드
                      </label>
                      <input
                        type="text"
                        value={semesterId}
                        onChange={e => setSemesterId(e.target.value)}
                        className="w-full px-3 py-1.5 text-[13px] bg-white rounded-xl border border-black/10 focus:border-[#0071E3] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11.5px] font-medium text-[#6E6E73] block mb-1">
                        학기 시작일 (개강)
                      </label>
                      <input
                        type="date"
                        value={startDate}
                        onChange={e => setStartDate(e.target.value)}
                        className="w-full px-3 py-1.5 text-[13px] bg-white rounded-xl border border-black/10 focus:border-[#0071E3] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11.5px] font-medium text-[#6E6E73] block mb-1">
                        학기 종료일 (종강)
                      </label>
                      <input
                        type="date"
                        value={endDate}
                        onChange={e => setEndDate(e.target.value)}
                        className="w-full px-3 py-1.5 text-[13px] bg-white rounded-xl border border-black/10 focus:border-[#0071E3] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Program Type Segmented Control */}
                  <div className="pt-2.5 border-t border-black/[0.06]">
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-[11.5px] font-medium text-[#6E6E73] flex items-center gap-1.5">
                        <GraduationCap className="w-3.5 h-3.5 text-[#0071E3]" />
                        <span>개설 과정 구분</span>
                      </label>
                      <span className="text-[11px] text-[#86868B]">
                        학부와 대학원 시간표를 각각 올려도 모두 누적 등록됩니다
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 bg-black/[0.04] p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => setProgramType('학부')}
                        className={`py-1.5 px-3 rounded-lg text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-all ${
                          programType === '학부'
                            ? 'bg-white text-[#0071E3] shadow-apple-sm'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-blue-500" />
                        <span>🎓 학부 과정 시간표</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setProgramType('대학원')}
                        className={`py-1.5 px-3 rounded-lg text-[12.5px] font-semibold flex items-center justify-center gap-2 transition-all ${
                          programType === '대학원'
                            ? 'bg-white text-purple-600 shadow-apple-sm'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-purple-500" />
                        <span>🏛️ 대학원 과정 시간표</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Parsing Summary Cards */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3 bg-white rounded-2xl border border-black/[0.08] shadow-apple-sm text-center">
                    <span className="text-[11px] text-[#86868B] block">인식된 총 강좌</span>
                    <strong className="text-[18px] text-[#1D1D1F] font-bold">
                      {parseResult.totalCourses}개
                    </strong>
                  </div>
                  <div className="p-3 bg-white rounded-2xl border border-black/[0.08] shadow-apple-sm text-center">
                    <span className="text-[11px] text-[#86868B] block">요일별 수업 슬롯</span>
                    <strong className="text-[18px] text-[#0071E3] font-bold">
                      {parseResult.totalSlots}건
                    </strong>
                  </div>
                  <div className="p-3 bg-white rounded-2xl border border-black/[0.08] shadow-apple-sm text-center">
                    <span className="text-[11px] text-[#86868B] block">기존 매핑 호실</span>
                    <strong className="text-[18px] text-emerald-600 font-bold">
                      {parseResult.matchedRooms.length}개 호실
                    </strong>
                  </div>
                </div>

                {/* Unmatched Rooms Option */}
                {parseResult.unmatchedRooms.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-2">
                    <div className="flex items-start gap-2">
                      <Layers className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="text-[13px] font-semibold text-[#1D1D1F]">
                          시간표에 미등록 호실 {parseResult.unmatchedRooms.length}개 발견
                        </span>
                        <p className="text-[12px] text-[#6E6E73] mt-0.5 leading-relaxed">
                          설계실/스튜디오 등 ({parseResult.unmatchedRooms.slice(0, 8).map(u => u.roomCode).join(', ')}
                          {parseResult.unmatchedRooms.length > 8 ? ' 외' : ''})이 발견되었습니다.
                        </p>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={autoCreateRooms}
                        onChange={e => setAutoCreateRooms(e.target.checked)}
                        className="w-4 h-4 rounded text-[#0071E3] focus:ring-[#0071E3]"
                      />
                      <span className="text-[12px] font-medium text-[#1D1D1F]">
                        미등록된 호실들도 강의실 목록에 자동 생성 및 등록하기 (권장)
                      </span>
                    </label>
                  </div>
                )}

                {/* Overwrite or Merge Option Cards */}
                <div className="p-3.5 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#1D1D1F]">
                      기존 시간표 처리 방식
                    </span>
                    <span className="text-[11px] text-[#86868B] flex items-center gap-1">
                      <Info className="w-3 h-3" /> 대관 내역은 항상 안전하게 보존됩니다
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setReplaceExisting(false)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        !replaceExisting
                          ? 'border-[#0071E3] bg-white ring-2 ring-[#0071E3]/20 shadow-apple-sm'
                          : 'border-black/10 hover:border-black/20 bg-white/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            !replaceExisting
                              ? 'border-[#0071E3] bg-[#0071E3]'
                              : 'border-black/30 bg-white'
                          }`}
                        >
                          {!replaceExisting && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <span className="text-[12.5px] font-bold text-[#1D1D1F]">
                          병합 추가 (권장 ⭐)
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6E6E73] mt-1 pl-5 leading-relaxed">
                        기존 시간표를 유지하고, <strong>없는 과목만 지능적으로 추가</strong>합니다. 학부와 대학원 시간표를 각각 등록할 때 필수입니다.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setReplaceExisting(true)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        replaceExisting
                          ? 'border-amber-500 bg-white ring-2 ring-amber-500/20 shadow-apple-sm'
                          : 'border-black/10 hover:border-black/20 bg-white/60'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            replaceExisting
                              ? 'border-amber-500 bg-amber-500'
                              : 'border-black/30 bg-white'
                          }`}
                        >
                          {replaceExisting && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                        </div>
                        <span className="text-[12.5px] font-bold text-[#1D1D1F]">
                          전체 교체 (덮어쓰기)
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6E6E73] mt-1 pl-5 leading-relaxed">
                        [{semesterName}]의 이전 수업들을 모두 지우고 이 파일 데이터로만 새로 등록합니다.
                      </p>
                    </button>
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-[#F5F5F7] border-t border-black/[0.06] flex items-center justify-between">
            <button
              onClick={onClose}
              className="apple-pressable px-4 py-2 rounded-xl bg-white border border-black/[0.1] text-[#1D1D1F] text-[13px] font-medium shadow-apple-sm hover:bg-black/[0.02]"
            >
              취소
            </button>

            <button
              disabled={!parseResult || isProcessing}
              onClick={handleConfirmImport}
              className={`apple-pressable px-5 py-2 rounded-xl text-[13px] font-semibold text-white shadow-apple-sm flex items-center gap-1.5 transition-all ${
                parseResult && !isProcessing
                  ? 'bg-[#0071E3] hover:bg-[#0077ED] active:scale-[0.98]'
                  : 'bg-black/20 cursor-not-allowed text-white/70'
              }`}
            >
              {isProcessing ? '시간표 등록 중...' : '시간표 등록 및 적용'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  );
};
