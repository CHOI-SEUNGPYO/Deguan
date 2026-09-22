import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Plus,
  Trash2,
  Edit2,
  Calendar,
  Clock,
  User,
  BookOpen,
  MapPin,
  Check,
  FileSpreadsheet,
  Search,
  ArrowUpDown,
  Layers,
  LayoutGrid,
  Table as TableIcon,
  CalendarDays,
  Sparkles,
  GraduationCap,
} from 'lucide-react';
import { Room, RegularClass, RegularClassInput } from '../types/reservation';
import { isLabRoom, isStudioRoom, isSeminarRoom, isLectureRoom } from '../utils/roomFilter';
import { TIME_SLOTS } from '../hooks/useReservationStore';

export type TimetableSortKey = 'day' | 'time' | 'room' | 'name' | 'professor';
export type TimetableViewMode = 'by_day' | 'by_room' | 'table';

interface TimetableManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  rooms: Room[];
  regularClasses: RegularClass[];
  onAddClass: (input: RegularClassInput) => boolean;
  onUpdateClass: (id: string, input: Partial<RegularClassInput>) => boolean;
  onDeleteClass: (id: string) => boolean;
  onDeleteAllClasses?: () => void;
  onOpenTimetableImport?: () => void;
}

export const TimetableManagerModal: React.FC<TimetableManagerModalProps> = ({
  isOpen,
  onClose,
  rooms,
  regularClasses,
  onAddClass,
  onUpdateClass,
  onDeleteClass,
  onDeleteAllClasses,
  onOpenTimetableImport,
}) => {
  // View and Filter State
  const [viewMode, setViewMode] = useState<TimetableViewMode>('by_day');
  const [sortBy, setSortBy] = useState<TimetableSortKey>('day');
  const [selectedRoomId, setSelectedRoomId] = useState<string>('all');
  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [selectedProgramType, setSelectedProgramType] = useState<'all' | '학부' | '대학원'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Form State for Add / Edit
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formRoomId, setFormRoomId] = useState<string>(rooms[0]?.id || '');
  const [formDay, setFormDay] = useState<string>('월');
  const [formStartTime, setFormStartTime] = useState<string>('09:00');
  const [formEndTime, setFormEndTime] = useState<string>('12:00');
  const [formCourseName, setFormCourseName] = useState<string>('');
  const [formCourseCode, setFormCourseCode] = useState<string>('');
  const [formProfessor, setFormProfessor] = useState<string>('');
  const [formProgramType, setFormProgramType] = useState<'학부' | '대학원'>('학부');

  // Fast Room Lookup Map
  const roomMap = useMemo(() => {
    const map = new Map<string, Room>();
    rooms.forEach(r => map.set(r.id, r));
    return map;
  }, [rooms]);

  // Overall Statistics Summary
  const stats = useMemo(() => {
    const total = regularClasses.length;
    const professors = new Set(regularClasses.map(c => c.professor).filter(Boolean)).size;
    const assignedRooms = new Set(regularClasses.map(c => c.roomId)).size;
    const gradCount = regularClasses.filter(c => c.programType === '대학원').length;
    const undergradCount = total - gradCount;
    return { total, professors, assignedRooms, gradCount, undergradCount };
  }, [regularClasses]);

  // Start adding a new class
  const handleStartAdd = () => {
    setIsEditing(true);
    setEditingId(null);
    setFormRoomId(selectedRoomId === 'all' ? (rooms[0]?.id || '') : selectedRoomId);
    setFormDay(selectedDay === 'all' ? '월' : selectedDay);
    setFormStartTime('09:00');
    setFormEndTime('12:00');
    setFormCourseName('');
    setFormCourseCode('');
    setFormProfessor('');
    setFormProgramType('학부');
  };

  // Start editing an existing class
  const handleStartEdit = (cls: RegularClass) => {
    setIsEditing(true);
    setEditingId(cls.id);
    setFormRoomId(cls.roomId);
    setFormDay(cls.day);
    setFormStartTime(cls.startTime);
    setFormEndTime(cls.endTime);
    setFormCourseName(cls.courseName);
    setFormCourseCode(cls.courseCode);
    setFormProfessor(cls.professor);
    setFormProgramType(cls.programType || '학부');
  };

  // Submit form
  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCourseName.trim()) return;

    if (editingId) {
      onUpdateClass(editingId, {
        roomId: formRoomId,
        day: formDay,
        startTime: formStartTime,
        endTime: formEndTime,
        courseName: formCourseName,
        courseCode: formCourseCode,
        professor: formProfessor,
        programType: formProgramType,
      });
    } else {
      onAddClass({
        roomId: formRoomId,
        day: formDay,
        startTime: formStartTime,
        endTime: formEndTime,
        courseName: formCourseName,
        courseCode: formCourseCode,
        professor: formProfessor,
        programType: formProgramType,
      });
    }
    setIsEditing(false);
    setEditingId(null);
  };

  const handleCancelForm = () => {
    setIsEditing(false);
    setEditingId(null);
  };

  const handleDelete = (id: string, name: string) => {
    if (window.confirm(`[${name}] 정규 수업을 시간표에서 삭제하시겠습니까?`)) {
      onDeleteClass(id);
    }
  };

  // Filter list
  const filteredList = useMemo(() => {
    return regularClasses.filter(c => {
      if (selectedRoomId !== 'all' && c.roomId !== selectedRoomId) return false;
      if (selectedDay !== 'all' && c.day !== selectedDay) return false;
      if (selectedProgramType !== 'all' && (c.programType || '학부') !== selectedProgramType) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const courseMatch = c.courseName && c.courseName.toLowerCase().includes(q);
        const profMatch = c.professor && c.professor.toLowerCase().includes(q);
        const codeMatch = c.courseCode && c.courseCode.toLowerCase().includes(q);
        const roomMatch = c.roomId && (c.roomId.toLowerCase().includes(q) || `${c.roomId}호`.includes(q));

        const room = roomMap.get(c.roomId);
        let roomCategoryMatch = false;
        if (room) {
          if ((q.includes('전산') || q.includes('컴퓨터') || q.includes('cad') || q.includes('캐드') || q.includes('실습')) && isLabRoom(room)) {
            roomCategoryMatch = true;
          } else if ((q.includes('설계') || q.includes('스튜디오')) && isStudioRoom(room)) {
            roomCategoryMatch = true;
          } else if ((q.includes('세미나') || q.includes('연구') || q.includes('yb')) && isSeminarRoom(room)) {
            roomCategoryMatch = true;
          } else if ((q.includes('일반강의') || q === '강의실') && isLectureRoom(room)) {
            roomCategoryMatch = true;
          }
        }

        if (!courseMatch && !profMatch && !codeMatch && !roomMatch && !roomCategoryMatch) return false;
      }
      return true;
    });
  }, [regularClasses, selectedRoomId, selectedDay, selectedProgramType, searchQuery, roomMap]);

  // Sort list dynamically
  const dayOrder: Record<string, number> = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 7 };
  const sortedList = useMemo(() => {
    return [...filteredList].sort((a, b) => {
      if (sortBy === 'day') {
        const dayDiff = (dayOrder[a.day] || 99) - (dayOrder[b.day] || 99);
        if (dayDiff !== 0) return dayDiff;
        const timeDiff = a.startTime.localeCompare(b.startTime);
        if (timeDiff !== 0) return timeDiff;
        return a.roomId.localeCompare(b.roomId, undefined, { numeric: true });
      } else if (sortBy === 'time') {
        const timeDiff = a.startTime.localeCompare(b.startTime);
        if (timeDiff !== 0) return timeDiff;
        const dayDiff = (dayOrder[a.day] || 99) - (dayOrder[b.day] || 99);
        if (dayDiff !== 0) return dayDiff;
        return a.roomId.localeCompare(b.roomId, undefined, { numeric: true });
      } else if (sortBy === 'room') {
        const roomDiff = a.roomId.localeCompare(b.roomId, undefined, { numeric: true });
        if (roomDiff !== 0) return roomDiff;
        const dayDiff = (dayOrder[a.day] || 99) - (dayOrder[b.day] || 99);
        if (dayDiff !== 0) return dayDiff;
        return a.startTime.localeCompare(b.startTime);
      } else if (sortBy === 'name') {
        const nameDiff = a.courseName.localeCompare(b.courseName, 'ko-KR');
        if (nameDiff !== 0) return nameDiff;
        return (dayOrder[a.day] || 99) - (dayOrder[b.day] || 99);
      } else if (sortBy === 'professor') {
        const profDiff = a.professor.localeCompare(b.professor, 'ko-KR');
        if (profDiff !== 0) return profDiff;
        return a.courseName.localeCompare(b.courseName, 'ko-KR');
      }
      return 0;
    });
  }, [filteredList, sortBy]);

  // Grouped by Day
  const groupedByDay = useMemo(() => {
    const map = new Map<string, RegularClass[]>();
    ['월', '화', '수', '목', '금', '토'].forEach(d => map.set(d, []));
    sortedList.forEach(cls => {
      const arr = map.get(cls.day) || [];
      arr.push(cls);
      map.set(cls.day, arr);
    });
    return Array.from(map.entries()).filter(([_, items]) => items.length > 0);
  }, [sortedList]);

  // Grouped by Room
  const groupedByRoom = useMemo(() => {
    const map = new Map<string, RegularClass[]>();
    sortedList.forEach(cls => {
      const arr = map.get(cls.roomId) || [];
      arr.push(cls);
      map.set(cls.roomId, arr);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }));
  }, [sortedList]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="timetable-manager-modal-portal"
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

          {/* Floating Spring Modal Window */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative w-full max-w-5xl bg-white rounded-3xl shadow-apple-modal border border-black/10 text-[#1D1D1F] max-h-[90vh] flex flex-col z-10 overflow-hidden"
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-black/[0.06] flex items-center justify-between shrink-0 bg-[#F5F5F7]/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#0071E3]/10 text-[#0071E3] flex items-center justify-center shrink-0 shadow-apple-sm">
                  <BookOpen className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-[18px] font-bold tracking-tight text-[#1D1D1F]">
                      학기 정규 수업 시간표 관리
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#0071E3]/10 text-[#0071E3]">
                      총 {stats.total}개 수업 등록됨
                    </span>
                  </div>
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    학기별 정규 수업 변동 사항(과목 추가, 시간대/교수 변경, 폐강)을 실시간으로 관리합니다.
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

            {/* Quick Stats Banner */}
            <div className="px-6 py-2 bg-[#FBFBFD] border-b border-black/[0.04] flex items-center justify-between text-[11.5px] text-[#6E6E73] shrink-0">
              <div className="flex items-center gap-4">
                <span>등록 강좌: <strong className="text-[#1D1D1F] font-semibold">{stats.total}개</strong></span>
                <span className="text-black/20">|</span>
                <span>담당 교수: <strong className="text-[#1D1D1F] font-semibold">{stats.professors}명</strong></span>
                <span className="text-black/20">|</span>
                <span>배정 강의실: <strong className="text-[#1D1D1F] font-semibold">{stats.assignedRooms}개 호실</strong></span>
                <span className="text-black/20">|</span>
                <span>과정 구분: <strong className="text-[#0071E3] font-semibold">학부 {stats.undergradCount}</strong> / <strong className="text-purple-600 font-semibold">대학원 {stats.gradCount}</strong></span>
              </div>

              {/* View Mode Segmented Controls */}
              <div className="inline-flex bg-black/[0.05] p-0.5 rounded-xl shrink-0">
                <button
                  onClick={() => setViewMode('by_day')}
                  className={`apple-pressable flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold rounded-lg transition-all ${
                    viewMode === 'by_day' ? 'bg-white text-[#1D1D1F] shadow-apple-sm' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <CalendarDays className="w-3.5 h-3.5 text-[#0071E3]" />
                  <span>요일별 묶어보기</span>
                </button>
                <button
                  onClick={() => setViewMode('by_room')}
                  className={`apple-pressable flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold rounded-lg transition-all ${
                    viewMode === 'by_room' ? 'bg-white text-[#1D1D1F] shadow-apple-sm' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 text-[#0071E3]" />
                  <span>강의실별 묶어보기</span>
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`apple-pressable flex items-center gap-1 px-2.5 py-1 text-[11.5px] font-semibold rounded-lg transition-all ${
                    viewMode === 'table' ? 'bg-white text-[#1D1D1F] shadow-apple-sm' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <TableIcon className="w-3.5 h-3.5 text-[#0071E3]" />
                  <span>컴팩트 표 보기</span>
                </button>
              </div>
            </div>

            {/* Filter & Sort Controls Toolbar */}
            <div className="px-6 py-3 border-b border-black/[0.06] space-y-2.5 shrink-0 bg-white">
              {/* Row 1: Filters on Left, Actions on Right */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Room Selector */}
                  <select
                    value={selectedRoomId}
                    onChange={e => {
                      setSelectedRoomId(e.target.value);
                      setIsEditing(false);
                    }}
                    className="pl-3 pr-7 py-1.5 text-[12.5px] font-semibold bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                  >
                    <option value="all">전체 강의실 (모든 호실)</option>
                    {rooms.map(r => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.capacity}석 / {r.type})
                      </option>
                    ))}
                  </select>

                  {/* Day Filter */}
                  <div className="inline-flex bg-black/[0.05] p-0.5 rounded-xl shrink-0">
                    {['all', '월', '화', '수', '목', '금', '토'].map(d => (
                      <button
                        key={d}
                        onClick={() => setSelectedDay(d)}
                        className={`apple-pressable px-2.5 py-1 text-[11.5px] font-medium rounded-lg transition-all whitespace-nowrap ${
                          selectedDay === d ? 'bg-white text-[#1D1D1F] shadow-apple-sm font-semibold' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {d === 'all' ? '전체 요일' : `${d}요일`}
                      </button>
                    ))}
                  </div>

                  {/* Program Filter */}
                  <div className="inline-flex bg-black/[0.05] p-0.5 rounded-xl shrink-0">
                    {(['all', '학부', '대학원'] as const).map(pt => (
                      <button
                        key={pt}
                        onClick={() => setSelectedProgramType(pt)}
                        className={`apple-pressable px-2.5 py-1 text-[11.5px] font-medium rounded-lg transition-all whitespace-nowrap ${
                          selectedProgramType === pt
                            ? pt === '대학원'
                              ? 'bg-purple-600 text-white shadow-apple-sm font-semibold'
                              : pt === '학부'
                              ? 'bg-[#0071E3] text-white shadow-apple-sm font-semibold'
                              : 'bg-white text-[#1D1D1F] shadow-apple-sm font-semibold'
                            : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                        }`}
                      >
                        {pt === 'all' ? '전체 과정' : pt}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right Action Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  {onDeleteAllClasses && regularClasses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            '정말로 모든 강의실의 정규 수업 시간표를 전체 삭제하시겠습니까?\n(대관 내역 및 강의실 정보는 안전하게 유지됩니다.)'
                          )
                        ) {
                          onDeleteAllClasses();
                        }
                      }}
                      className="apple-pressable flex items-center gap-1 px-3 py-1.5 rounded-xl bg-red-50 text-red-600 border border-red-200/70 text-[12px] font-semibold shadow-apple-sm hover:bg-red-100 transition-colors whitespace-nowrap shrink-0"
                      title="등록된 모든 강의실의 정규 수업 시간표 전체 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>전체 삭제</span>
                    </button>
                  )}

                  {!isEditing && (
                    <button
                      onClick={handleStartAdd}
                      className="apple-pressable flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0071E3] text-white text-[12px] font-semibold shadow-apple-sm shadow-blue-500/20 whitespace-nowrap shrink-0"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      <span>수업 등록</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Row 2: Search Input + Sort Dropdown + Result Count */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex-1 min-w-[240px] flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F5F5F7] border border-black/[0.06]">
                  <Search className="w-4 h-4 text-[#86868B] shrink-0" />
                  <input
                    type="text"
                    placeholder="과목명, 담당 교수명, 과목 코드 또는 호실 검색..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="w-full bg-transparent text-[13px] text-[#1D1D1F] focus:outline-none placeholder:text-[#86868B]"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="text-[#86868B] hover:text-[#1D1D1F] p-0.5 rounded-full hover:bg-black/5"
                      title="검색어 초기화"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Dynamic Sorting Dropdown */}
                <div className="flex items-center gap-1.5 shrink-0">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#0071E3] shrink-0" />
                  <select
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value as TimetableSortKey)}
                    className="pl-2.5 pr-7 py-1.5 text-[12px] font-semibold bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                  >
                    <option value="day">정렬: 요일순 (월~토)</option>
                    <option value="time">정렬: 시작 시간순</option>
                    <option value="room">정렬: 강의실 호실순</option>
                    <option value="name">정렬: 과목명 (가나다)</option>
                    <option value="professor">정렬: 교수명 (가나다)</option>
                  </select>
                </div>

                <div className="text-[12px] font-medium text-[#6E6E73] whitespace-nowrap px-1 shrink-0">
                  결과: <strong className="text-[#0071E3] font-semibold">{sortedList.length}개</strong> 강좌
                </div>
              </div>
            </div>

            {/* Add / Edit Form Panel */}
            <AnimatePresence>
              {isEditing && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleSave}
                  className="p-4 mx-6 my-2 bg-[#FBFBFD] rounded-2xl border border-black/[0.08] shadow-apple-sm space-y-3 shrink-0"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-black/[0.04]">
                    <span className="text-[13px] font-bold text-[#1D1D1F]">
                      {editingId ? '정규 수업 정보 수정' : '신규 정규 수업 등록'}
                    </span>
                    <span className="text-[11px] text-[#86868B]">
                      {formRoomId}호 / {formDay}요일 {formStartTime}~{formEndTime}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        강의실 <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formRoomId}
                        onChange={e => setFormRoomId(e.target.value)}
                        className="w-full px-3 py-1.5 text-[12px] font-semibold bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      >
                        {rooms.map(r => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.floor}층 / {r.capacity}석)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        과목명 <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="예: 건축시공기술"
                        value={formCourseName}
                        onChange={e => setFormCourseName(e.target.value)}
                        className="w-full px-3 py-1.5 text-[12px] bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        담당 교수 <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="예: 김상용"
                        value={formProfessor}
                        onChange={e => setFormProfessor(e.target.value)}
                        className="w-full px-3 py-1.5 text-[12px] bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        과목 코드 (선택)
                      </label>
                      <input
                        type="text"
                        placeholder="018-O03060 (0756)"
                        value={formCourseCode}
                        onChange={e => setFormCourseCode(e.target.value)}
                        className="w-full px-3 py-1.5 text-[12px] bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        과정 구분 <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formProgramType}
                        onChange={e => setFormProgramType(e.target.value as '학부' | '대학원')}
                        className="w-full px-3 py-1.5 text-[12px] bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      >
                        <option value="학부">학부</option>
                        <option value="대학원">대학원</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        요일 <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formDay}
                        onChange={e => setFormDay(e.target.value)}
                        className="w-full px-3 py-1.5 text-[12px] bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      >
                        {['월', '화', '수', '목', '금', '토'].map(d => (
                          <option key={d} value={d}>
                            {d}요일
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        시작 시간 <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formStartTime}
                        onChange={e => setFormStartTime(e.target.value)}
                        className="w-full px-3 py-1.5 text-[12px] font-mono bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      >
                        {TIME_SLOTS.map(t => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6E6E73] mb-1">
                        종료 시간 <span className="text-red-500">*</span>
                      </label>
                      <select
                        value={formEndTime}
                        onChange={e => setFormEndTime(e.target.value)}
                        className="w-full px-3 py-1.5 text-[12px] font-mono bg-white rounded-xl border border-black/[0.08] focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                      >
                        {TIME_SLOTS.map(t => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                        <option value="21:30">21:30</option>
                        <option value="22:00">22:00</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCancelForm}
                      className="apple-pressable px-3 py-1 text-[12px] text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/5 rounded-lg"
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      className="apple-pressable px-4 py-1 text-[12px] font-semibold bg-[#0071E3] text-white rounded-lg shadow-apple-sm flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{editingId ? '수정 완료' : '등록 저장'}</span>
                    </button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Content Area according to viewMode */}
            <div className="flex-1 overflow-y-auto p-6 min-h-[300px]">
              {sortedList.length === 0 ? (
                <div className="h-56 flex flex-col items-center justify-center text-[#86868B]">
                  <BookOpen className="w-10 h-10 stroke-1 mb-2 opacity-30 text-[#0071E3]" />
                  <p className="text-[14px] font-medium text-[#1D1D1F]">일치하는 정규 수업이 없습니다.</p>
                  <p className="text-[12px] text-[#86868B] mt-0.5">필터 조건을 변경하거나 검색어를 초기화해보세요.</p>
                  <button
                    onClick={handleStartAdd}
                    className="mt-3 text-[12px] text-[#0071E3] font-semibold hover:underline"
                  >
                    + 신규 수업 직접 등록하기
                  </button>
                </div>
              ) : viewMode === 'table' ? (
                /* MODE C: High Density Table View (Apple Numbers style) */
                <div className="overflow-x-auto rounded-2xl border border-black/[0.08] shadow-apple-sm bg-white">
                  <table className="w-full text-left border-collapse text-[12.5px]">
                    <thead>
                      <tr className="bg-[#F5F5F7] border-b border-black/[0.08] text-[11.5px] font-bold text-[#6E6E73]">
                        <th className="py-2.5 px-3.5">요일</th>
                        <th className="py-2.5 px-3.5">시간</th>
                        <th className="py-2.5 px-3.5">강의실</th>
                        <th className="py-2.5 px-3.5">과목명</th>
                        <th className="py-2.5 px-3.5">담당 교수</th>
                        <th className="py-2.5 px-3.5">과정</th>
                        <th className="py-2.5 px-3.5">과목코드</th>
                        <th className="py-2.5 px-3.5 text-right">관리</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-black/[0.04]">
                      {sortedList.map((cls, idx) => {
                        const room = roomMap.get(cls.roomId);
                        return (
                          <tr
                            key={cls.id}
                            className={`hover:bg-blue-50/40 transition-colors ${idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFC]'}`}
                          >
                            <td className="py-2.5 px-3.5 font-bold text-[#1D1D1F]">
                              <span className="px-2 py-0.5 rounded-md bg-black/[0.05] text-[11px]">
                                {cls.day}요일
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[#0071E3] font-semibold whitespace-nowrap">
                              {cls.startTime} ~ {cls.endTime}
                            </td>
                            <td className="py-2.5 px-3.5">
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#0071E3]/10 text-[#0071E3]">
                                {room ? `${room.name}호` : `${cls.roomId}호`}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 font-bold text-[#1D1D1F]">
                              {cls.courseName}
                            </td>
                            <td className="py-2.5 px-3.5 text-[#1D1D1F] font-medium">
                              {cls.professor || '-'}
                            </td>
                            <td className="py-2.5 px-3.5">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10.5px] font-bold ${
                                  cls.programType === '대학원'
                                    ? 'bg-purple-100 text-purple-700'
                                    : 'bg-blue-100 text-[#0071E3]'
                                }`}
                              >
                                {cls.programType || '학부'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3.5 font-mono text-[#86868B] text-[11px]">
                              {cls.courseCode || '-'}
                            </td>
                            <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                              <button
                                onClick={() => handleStartEdit(cls)}
                                className="apple-pressable p-1.5 rounded-lg text-[#6E6E73] hover:text-[#0071E3] hover:bg-blue-50 transition-colors mr-1"
                                title="수정"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(cls.id, cls.courseName)}
                                className="apple-pressable p-1.5 rounded-lg text-[#6E6E73] hover:text-red-600 hover:bg-red-50 transition-colors"
                                title="삭제"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : viewMode === 'by_day' ? (
                /* MODE A: Grouped by Day (Default) */
                <div className="space-y-6">
                  {groupedByDay.map(([day, classes]) => (
                    <div key={day} className="space-y-2.5">
                      {/* Day Header */}
                      <div className="flex items-center justify-between pb-1 border-b border-black/[0.06]">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-[#0071E3]" />
                          <h3 className="text-[15px] font-bold text-[#1D1D1F]">
                            {day}요일 정규 수업
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-black/[0.05] text-[#6E6E73]">
                            {classes.length}개 강좌
                          </span>
                        </div>
                      </div>

                      {/* Day Grid Cards */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {classes.map(cls => {
                          const room = roomMap.get(cls.roomId);
                          return (
                            <motion.div
                              key={cls.id}
                              whileHover={{ scale: 1.01 }}
                              whileTap={{ scale: 0.99 }}
                              className="p-3.5 rounded-2xl bg-white border border-black/[0.06] shadow-apple-sm flex items-center justify-between gap-3 hover:border-black/15 transition-all"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-[#0071E3]/10 text-[#0071E3] border border-[#0071E3]/20 flex items-center gap-1">
                                    <MapPin className="w-3 h-3 text-[#0071E3]" />
                                    {room ? `${room.name}호` : `${cls.roomId}호`}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                      cls.programType === '대학원'
                                        ? 'bg-purple-100 text-purple-700'
                                        : 'bg-blue-100 text-[#0071E3]'
                                    }`}
                                  >
                                    {cls.programType || '학부'}
                                  </span>
                                  <span className="text-[11.5px] font-mono font-semibold text-[#0071E3] flex items-center gap-1 ml-0.5">
                                    <Clock className="w-3 h-3" /> {cls.startTime} ~ {cls.endTime}
                                  </span>
                                </div>

                                <div className="text-[14px] font-bold text-[#1D1D1F] tracking-tight truncate">
                                  {cls.courseName}
                                </div>

                                <div className="text-[11.5px] text-[#6E6E73] flex items-center gap-2 mt-0.5">
                                  <span className="flex items-center gap-1">
                                    <User className="w-3 h-3 text-[#86868B]" />
                                    <strong className="text-[#1D1D1F] font-semibold">{cls.professor || '미지정'}</strong>
                                  </span>
                                  {cls.courseCode && (
                                    <span className="text-[10px] text-[#86868B] font-mono">
                                      [{cls.courseCode}]
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleStartEdit(cls)}
                                  className="apple-pressable p-1.5 rounded-xl text-[#6E6E73] hover:text-[#0071E3] hover:bg-blue-50 transition-colors"
                                  title="수정"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(cls.id, cls.courseName)}
                                  className="apple-pressable p-1.5 rounded-xl text-[#6E6E73] hover:text-red-600 hover:bg-red-50 transition-colors"
                                  title="삭제"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                /* MODE B: Grouped by Room */
                <div className="space-y-6">
                  {groupedByRoom.map(([roomId, classes]) => {
                    const room = roomMap.get(roomId);
                    return (
                      <div key={roomId} className="space-y-2.5">
                        {/* Room Header */}
                        <div className="flex items-center justify-between pb-1 border-b border-black/[0.06]">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-lg text-[12px] font-bold bg-[#0071E3] text-white">
                              {room ? `${room.name}호` : `${roomId}호`}
                            </span>
                            <span className="text-[12px] text-[#6E6E73] font-medium">
                              {room ? `${room.building} ${room.floor}층 · ${room.capacity}석 · ${room.type}` : ''}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-black/[0.05] text-[#6E6E73]">
                              {classes.length}개 강좌
                            </span>
                          </div>
                        </div>

                        {/* Room Grid Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {classes.map(cls => (
                            <motion.div
                              key={cls.id}
                              whileHover={{ scale: 1.01 }}
                              whileTap={{ scale: 0.99 }}
                              className="p-3.5 rounded-2xl bg-white border border-black/[0.06] shadow-apple-sm flex items-center justify-between gap-3 hover:border-black/15 transition-all"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                  <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/[0.05] text-[#1D1D1F]">
                                    {cls.day}요일
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                      cls.programType === '대학원'
                                        ? 'bg-purple-100 text-purple-700'
                                        : 'bg-blue-100 text-[#0071E3]'
                                    }`}
                                  >
                                    {cls.programType || '학부'}
                                  </span>
                                  <span className="text-[11.5px] font-mono font-semibold text-[#0071E3] flex items-center gap-1 ml-0.5">
                                    <Clock className="w-3 h-3" /> {cls.startTime} ~ {cls.endTime}
                                  </span>
                                </div>

                                <div className="text-[14px] font-bold text-[#1D1D1F] tracking-tight truncate">
                                  {cls.courseName}
                                </div>

                                <div className="text-[11.5px] text-[#6E6E73] flex items-center gap-2 mt-0.5">
                                  <span className="flex items-center gap-1">
                                    <User className="w-3 h-3 text-[#86868B]" />
                                    <strong className="text-[#1D1D1F] font-semibold">{cls.professor || '미지정'}</strong>
                                  </span>
                                  {cls.courseCode && (
                                    <span className="text-[10px] text-[#86868B] font-mono">
                                      [{cls.courseCode}]
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  onClick={() => handleStartEdit(cls)}
                                  className="apple-pressable p-1.5 rounded-xl text-[#6E6E73] hover:text-[#0071E3] hover:bg-blue-50 transition-colors"
                                  title="수정"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => handleDelete(cls.id, cls.courseName)}
                                  className="apple-pressable p-1.5 rounded-xl text-[#6E6E73] hover:text-red-600 hover:bg-red-50 transition-colors"
                                  title="삭제"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
