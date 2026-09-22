import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Calendar,
  Clock,
  MapPin,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  User,
  UserCheck,
  Phone,
  FileText,
  Repeat,
  CalendarDays,
  Plus,
  Trash2,
  Building,
  EyeOff,
} from 'lucide-react';
import {
  Room,
  RoomInput,
  Reservation,
  NewReservationInput,
  CollisionValidationResult,
  BatchReservationResult,
  ReservationCategory,
} from '../types/reservation';
import { TIME_SLOTS, getDayOfWeekFromDate, DAY_NAMES, getTodayDateString, addDays } from '../hooks/useReservationStore';
import { formatDateTime } from '../utils/dateTime';
import { DEFAULT_ROOM_CAPACITY, ROOM_TYPES } from '../constants/appConstants';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRoomId?: string;
  initialDate?: string;
  initialStartTime?: string;
  initialEndTime?: string;
  rooms: Room[];
  editingReservation?: Reservation | null;
  onAddReservation: (input: NewReservationInput) => boolean;
  onUpdateReservation?: (id: string, input: NewReservationInput) => boolean;
  onAddReservationsBatch?: (inputs: NewReservationInput[]) => BatchReservationResult;
  onEnsureRoom?: (name: string, floor?: number, capacity?: number, type?: string) => Room;
  onUpdateRoom?: (id: string, updates: Partial<RoomInput>) => boolean;
  validateReservation: (input: NewReservationInput, excludeReservationId?: string) => CollisionValidationResult;
}

type DateBookingMode = 'single' | 'multi' | 'recurring';

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  initialRoomId,
  initialDate = getTodayDateString(),
  initialStartTime = '09:00',
  initialEndTime = '10:30',
  rooms,
  editingReservation = null,
  onAddReservation,
  onUpdateReservation,
  onAddReservationsBatch,
  onEnsureRoom,
  onUpdateRoom,
  validateReservation,
}) => {
  const isEditing = !!editingReservation;

  // Basic form fields
  const [roomId, setRoomId] = useState<string>(initialRoomId || rooms[0]?.id || '');
  const [isCustomRoom, setIsCustomRoom] = useState(false);
  const [customRoomName, setCustomRoomName] = useState('');
  const [customFloor, setCustomFloor] = useState(1);
  const [customCapacity, setCustomCapacity] = useState(DEFAULT_ROOM_CAPACITY);
  const [customType, setCustomType] = useState<string>(ROOM_TYPES.LECTURE);

  const [dateMode, setDateMode] = useState<DateBookingMode>('single');
  const [date, setDate] = useState(initialDate);

  // Multi-date state
  const [multiDates, setMultiDates] = useState<string[]>([initialDate]);
  const [pendingDate, setPendingDate] = useState(initialDate);

  // Recurring state
  const [recurringStartDate, setRecurringStartDate] = useState(initialDate);
  const [recurringWeeks, setRecurringWeeks] = useState(4); // 2, 4, 8, 16

  const [startTime, setStartTime] = useState(initialStartTime);
  const [endTime, setEndTime] = useState(initialEndTime);
  const [category, setCategory] = useState<ReservationCategory>('대관');
  const [applicant, setApplicant] = useState('');
  const [approver, setApprover] = useState('');
  const [contact, setContact] = useState('');
  const [purpose, setPurpose] = useState('');
  const [memo, setMemo] = useState('');

  // Real-time validation state
  const [validation, setValidation] = useState<CollisionValidationResult>({ isValid: true });

  // Reset or prefill fields on open
  useEffect(() => {
    if (!isOpen) return;

    if (editingReservation) {
      setRoomId(editingReservation.roomId);
      setIsCustomRoom(false);
      setDate(editingReservation.date);
      setMultiDates([editingReservation.date]);
      setDateMode('single');
      setStartTime(editingReservation.startTime);
      setEndTime(editingReservation.endTime);
      setCategory(editingReservation.category || '대관');
      setApplicant(editingReservation.applicant);
      setApprover(editingReservation.approver || '');
      setContact(editingReservation.contact || '');
      setPurpose(editingReservation.purpose);
      setMemo(editingReservation.memo || '');
    } else {
      const defRoomId = initialRoomId || rooms[0]?.id || '';
      setRoomId(defRoomId);
      setIsCustomRoom(false);
      setCustomRoomName('');
      const fallbackDate = initialDate || getTodayDateString();
      setDate(fallbackDate);
      setPendingDate(fallbackDate);
      setMultiDates([fallbackDate]);
      setRecurringStartDate(fallbackDate);
      setRecurringWeeks(4);
      setDateMode('single');
      setStartTime(initialStartTime || '09:00');
      setEndTime(initialEndTime || '10:30');
      setCategory('대관');
      setApplicant('');
      setApprover('');
      setContact('');
      setPurpose('');
      setMemo('');
    }
  }, [isOpen, editingReservation, initialRoomId, initialDate, initialStartTime, initialEndTime, rooms]);

  // Compute recurring dates safely in local time (preventing UTC off-by-one skew)
  const recurringDates = useMemo(() => {
    if (dateMode !== 'recurring') return [];
    if (!recurringStartDate) return [];
    const dates: string[] = [];
    for (let i = 0; i < recurringWeeks; i++) {
      dates.push(addDays(recurringStartDate, i * 7));
    }
    return dates;
  }, [dateMode, recurringStartDate, recurringWeeks]);

  // Target dates for submission
  const targetDates = useMemo(() => {
    if (dateMode === 'single') return [date];
    if (dateMode === 'multi') return multiDates;
    if (dateMode === 'recurring') return recurringDates;
    return [date];
  }, [dateMode, date, multiDates, recurringDates]);

  // Run validation on primary date
  useEffect(() => {
    if (!isOpen) return;
    const effectiveRoomId = isCustomRoom ? 'TEMP_CUSTOM' : roomId;
    const testDate = dateMode === 'single' ? date : targetDates[0] || date;

    const testInput: NewReservationInput = {
      roomId: effectiveRoomId,
      date: testDate,
      startTime,
      endTime,
      applicant: applicant || '임시신청자',
      approver: approver || '임시승인자',
      contact,
      purpose: purpose || '임시목적',
      memo,
    };
    const res = validateReservation(testInput, editingReservation?.id);
    setValidation(res);
  }, [
    isOpen,
    isCustomRoom,
    roomId,
    dateMode,
    date,
    targetDates,
    startTime,
    endTime,
    applicant,
    approver,
    contact,
    purpose,
    memo,
    editingReservation,
    validateReservation,
  ]);

  // Add date in multi-date mode
  const handleAddPendingDate = () => {
    if (!pendingDate) return;
    if (!multiDates.includes(pendingDate)) {
      const sorted = [...multiDates, pendingDate].sort();
      setMultiDates(sorted);
    }
  };

  // Remove date in multi-date mode
  const handleRemoveDate = (dToRemove: string) => {
    if (multiDates.length <= 1) {
      alert('최소 1개 이상의 날짜가 지정되어야 합니다.');
      return;
    }
    setMultiDates(prev => prev.filter(d => d !== dToRemove));
  };

  // Quick add +N weeks in multi-date mode
  const handleQuickAddWeek = (weekOffset: number) => {
    const baseStr = multiDates[multiDates.length - 1] || pendingDate || date;
    const nextStr = addDays(baseStr, weekOffset * 7);
    if (!multiDates.includes(nextStr)) {
      setMultiDates(prev => [...prev, nextStr].sort());
    }
  };

  // Form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Resolve room ID (create custom room if requested)
    let finalRoomId = roomId;
    if (isCustomRoom) {
      if (!customRoomName.trim()) {
        alert('신규 호실명을 입력해주세요.');
        return;
      }
      if (onEnsureRoom) {
        const created = onEnsureRoom(customRoomName.trim(), customFloor, customCapacity, customType);
        finalRoomId = created.id;
      }
    }

    // 2. Mode: Update existing reservation
    if (isEditing && editingReservation) {
      const input: NewReservationInput = {
        roomId: finalRoomId,
        date,
        startTime,
        endTime,
        applicant: applicant.trim(),
        approver: approver.trim(),
        contact: contact.trim(),
        purpose: purpose.trim(),
        memo: memo.trim(),
        category,
      };
      const ok = onUpdateReservation ? onUpdateReservation(editingReservation.id, input) : onAddReservation(input);
      if (ok) onClose();
      return;
    }

    // 3. Mode: Multiple or Recurring dates
    if (dateMode !== 'single' && targetDates.length > 1) {
      const batchInputs: NewReservationInput[] = targetDates.map(d => ({
        roomId: finalRoomId,
        date: d,
        startTime,
        endTime,
        applicant: applicant.trim(),
        approver: approver.trim(),
        contact: contact.trim(),
        purpose: purpose.trim(),
        memo: memo.trim(),
        category,
      }));

      if (onAddReservationsBatch) {
        const res = onAddReservationsBatch(batchInputs);
        if (res.successCount > 0) {
          onClose();
        }
      } else {
        // Fallback to sequential
        batchInputs.forEach(inp => onAddReservation(inp));
        onClose();
      }
      return;
    }

    // 4. Mode: Single date
    const singleInput: NewReservationInput = {
      roomId: finalRoomId,
      date: targetDates[0] || date,
      startTime,
      endTime,
      applicant: applicant.trim(),
      approver: approver.trim(),
      contact: contact.trim(),
      purpose: purpose.trim(),
      memo: memo.trim(),
      category,
    };
    const success = onAddReservation(singleInput);
    if (success) onClose();
  };

  const { dayName } = getDayOfWeekFromDate(date || getTodayDateString());

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="booking-modal-portal"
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
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative w-full max-w-xl bg-white rounded-3xl shadow-apple-modal border border-black/10 p-6 text-[#1D1D1F] overflow-hidden z-10 max-h-[92vh] flex flex-col"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3.5 border-b border-black/[0.06] shrink-0">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#0071E3]/10 text-[#0071E3]">
                    {isEditing ? '대관 정보 수정' : '신규 대관 등록'}
                  </span>
                  {isEditing && editingReservation?.createdAt && (
                    <span
                      className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-black/[0.05] text-[#6E6E73] border border-black/[0.04]"
                      title="대관이 최초 접수/등록된 일시입니다"
                    >
                      <Clock className="w-3 h-3 text-[#0071E3]" />
                      <span>대관 접수일시: <strong className="text-[#1D1D1F] font-semibold">{formatDateTime(editingReservation.createdAt)}</strong></span>
                    </span>
                  )}
                </div>
                <h2 className="text-[19px] font-bold tracking-tight text-[#1D1D1F]">
                  {isEditing ? '기존 대관 내역 수정' : '강의실 대관 신청'}
                </h2>
              </div>

              <button
                onClick={onClose}
                className="apple-pressable p-2 rounded-full hover:bg-black/5 text-[#86868B] hover:text-[#1D1D1F] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="mt-4 space-y-4 flex-1 overflow-y-auto pr-1">
              {/* Room Selection Row */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12px] font-semibold text-[#6E6E73] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#0071E3]" /> 강의실 선택
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomRoom(!isCustomRoom);
                      if (!isCustomRoom) setRoomId('__custom__');
                      else setRoomId(rooms[0]?.id || '');
                    }}
                    className="text-[11px] font-semibold text-[#0071E3] hover:underline flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    {isCustomRoom ? '기존 목록에서 선택' : '목록에 없는 호실 직접 입력'}
                  </button>
                </div>

                {!isCustomRoom ? (
                  <select
                    value={roomId}
                    onChange={e => {
                      if (e.target.value === '__custom__') {
                        setIsCustomRoom(true);
                      } else {
                        setRoomId(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] font-medium text-[#1D1D1F]"
                  >
                    {rooms.map(r => {
                      const badges: string[] = [];
                      if (r.isVisible === false) badges.push('뷰 숨김');
                      if (r.isBookable === false) badges.push('대관 불가 설정됨');
                      const badgeStr = badges.length > 0 ? ` [${badges.join(', ')}]` : '';
                      return (
                        <option key={r.id} value={r.id}>
                          {r.name} ({r.capacity}석 / {r.building} {r.floor}층 / {r.type}){badgeStr}
                        </option>
                      );
                    })}
                    <option value="__custom__">+ 신규 호실 직접 입력하기</option>
                  </select>
                ) : null}

                {/* Helper notice if selected room is hidden or non-bookable */}
                {!isCustomRoom && (() => {
                  const targetR = rooms.find(r => r.id === roomId);
                  if (!targetR) return null;

                  if (targetR.isBookable === false) {
                    return (
                      <div className="mt-2.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[12px] flex items-center justify-between gap-2 shadow-apple-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          <span className="truncate">
                            <strong>[{targetR.name}]</strong> 호실은 현재 <strong>'대관 불가'</strong>로 설정되어 있습니다.
                          </span>
                        </div>
                        {onUpdateRoom && (
                          <button
                            type="button"
                            onClick={() => onUpdateRoom(targetR.id, { isBookable: true })}
                            className="apple-pressable px-2.5 py-1 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] text-white font-semibold text-[11px] shadow-sm transition-colors shrink-0"
                          >
                            대관 가능으로 즉시 전환
                          </button>
                        )}
                      </div>
                    );
                  }

                  if (targetR.isVisible === false) {
                    return (
                      <div
                        title={`[${targetR.name}] 호실은 시간표 뷰에 상시 노출되지 않는 호실입니다. (대관 완료 시 해당 일자에 자동으로 표시됩니다)`}
                        className="mt-2.5 p-2.5 rounded-xl bg-blue-50/70 border border-blue-200/70 text-[#1D1D1F] text-[11.5px] flex items-center justify-between gap-2 shadow-apple-sm"
                      >
                        <div className="flex items-center gap-1.5 text-[#0071E3] flex-1 min-w-0">
                          <EyeOff className="w-3.5 h-3.5 shrink-0" />
                          <span className="leading-snug">
                            <strong>[{targetR.name}]</strong> 호실은 시간표 뷰에 상시 노출되지 않는 호실입니다. (대관 완료 시 해당 일자에 자동 표시)
                          </span>
                        </div>
                        {onUpdateRoom && (
                          <button
                            type="button"
                            onClick={() => onUpdateRoom(targetR.id, { isVisible: true })}
                            className="apple-pressable px-2.5 py-1 rounded-lg bg-white border border-blue-300 text-[#0071E3] hover:bg-blue-50 font-medium text-[11px] shadow-sm transition-colors shrink-0 whitespace-nowrap"
                          >
                            상시 노출로 변경
                          </button>
                        )}
                      </div>
                    );
                  }

                  return null;
                })()}

                {isCustomRoom && (
                  /* Custom Room Inputs */
                  <div className="p-3 rounded-2xl bg-[#0071E3]/5 border border-[#0071E3]/20 space-y-2.5">
                    <div className="text-[11px] font-bold text-[#0071E3] flex items-center gap-1">
                      <Building className="w-3.5 h-3.5" />
                      <span>신규 호실 정보 (대관 신청과 동시에 시스템에 자동 등록됩니다)</span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-[12px]">
                      <div className="col-span-2">
                        <input
                          type="text"
                          required
                          placeholder="호실명 (예: 122-1 또는 401호)"
                          value={customRoomName}
                          onChange={e => setCustomRoomName(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F] font-semibold"
                        />
                      </div>
                      <div>
                        <select
                          value={customFloor}
                          onChange={e => setCustomFloor(Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                        >
                          <option value={1}>1층</option>
                          <option value={2}>2층</option>
                          <option value={3}>3층</option>
                          <option value={4}>4층</option>
                          <option value={5}>5층</option>
                        </select>
                      </div>
                      <div>
                        <input
                          type="number"
                          min={1}
                          max={300}
                          placeholder="정원(석)"
                          value={customCapacity}
                          onChange={e => setCustomCapacity(Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[12px]">
                      <select
                        value={customType}
                        onChange={e => setCustomType(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      >
                        <option value="일반강의실">일반강의실</option>
                        <option value="컴퓨터실습실">컴퓨터실습실 (전산실)</option>
                        <option value="대형강의실">대형강의실</option>
                        <option value="연구/세미나실">연구/세미나실</option>
                        <option value="설계실">설계실</option>
                      </select>
                      <span className="text-[11px] text-[#6E6E73] flex items-center">
                        * 등록 후 강의실 관리에서 언제든 수정 가능
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Date Mode Tabs (Only when not editing) */}
              {!isEditing && (
                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <CalendarDays className="w-3.5 h-3.5 text-[#0071E3]" /> 대관 일정 방식
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-black/[0.04] rounded-xl text-[12px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setDateMode('single')}
                      className={`apple-pressable py-1.5 rounded-lg transition-all ${
                        dateMode === 'single'
                          ? 'bg-white text-[#0071E3] shadow-apple-sm'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      단일 날짜
                    </button>
                    <button
                      type="button"
                      onClick={() => setDateMode('multi')}
                      className={`apple-pressable py-1.5 rounded-lg transition-all ${
                        dateMode === 'multi'
                          ? 'bg-white text-[#0071E3] shadow-apple-sm'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      여러 날짜 선택
                    </button>
                    <button
                      type="button"
                      onClick={() => setDateMode('recurring')}
                      className={`apple-pressable py-1.5 rounded-lg transition-all ${
                        dateMode === 'recurring'
                          ? 'bg-white text-[#0071E3] shadow-apple-sm'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      정기 반복 대관
                    </button>
                  </div>
                </div>
              )}

              {/* Date Inputs according to DateMode */}
              {dateMode === 'single' && (
                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#0071E3]" /> 대관 일자
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={e => setDate(e.target.value)}
                      className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] font-medium text-[#1D1D1F]"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#86868B] pointer-events-none">
                      ({dayName})
                    </span>
                  </div>
                </div>
              )}

              {dateMode === 'multi' && (
                <div className="p-3 rounded-2xl bg-black/[0.03] border border-black/[0.06] space-y-2.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-semibold text-[#1D1D1F]">
                      선택된 날짜 ({multiDates.length}일 동시 신청)
                    </span>
                    <div className="flex items-center gap-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => handleQuickAddWeek(1)}
                        className="px-2 py-0.5 rounded bg-black/5 hover:bg-black/10 text-[#0071E3] font-medium"
                      >
                        +1주 후
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickAddWeek(2)}
                        className="px-2 py-0.5 rounded bg-black/5 hover:bg-black/10 text-[#0071E3] font-medium"
                      >
                        +2주 후
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={pendingDate}
                      onChange={e => setPendingDate(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-[13px] bg-white rounded-xl border border-black/[0.1]"
                    />
                    <button
                      type="button"
                      onClick={handleAddPendingDate}
                      className="apple-pressable px-3 py-1.5 bg-[#0071E3] text-white rounded-xl text-[12px] font-semibold hover:bg-[#0077ED]"
                    >
                      날짜 추가
                    </button>
                  </div>

                  {/* Date Chips */}
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-1">
                    {multiDates.map(dStr => {
                      const { dayName: dName } = getDayOfWeekFromDate(dStr);
                      return (
                        <span
                          key={dStr}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-black/[0.08] text-[12px] font-medium text-[#1D1D1F] shadow-apple-sm"
                        >
                          <span>
                            {dStr} ({dName})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveDate(dStr)}
                            className="text-[#86868B] hover:text-red-500 transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              {dateMode === 'recurring' && (
                <div className="p-3 rounded-2xl bg-black/[0.03] border border-black/[0.06] space-y-2.5">
                  <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[#1D1D1F]">
                    <Repeat className="w-4 h-4 text-[#0071E3]" />
                    <span>정기 반복 설정 (매주 같은 요일)</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[12px]">
                    <div>
                      <label className="block text-[#6E6E73] mb-1 font-medium">시작일</label>
                      <input
                        type="date"
                        value={recurringStartDate}
                        onChange={e => setRecurringStartDate(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      />
                    </div>

                    <div>
                      <label className="block text-[#6E6E73] mb-1 font-medium">반복 기간</label>
                      <select
                        value={recurringWeeks}
                        onChange={e => setRecurringWeeks(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-black/[0.1] text-[#1D1D1F]"
                      >
                        <option value={2}>2주간 반복 (2회)</option>
                        <option value={4}>4주간 반복 (4회 - 1개월)</option>
                        <option value={8}>8주간 반복 (8회 - 2개월)</option>
                        <option value={12}>12주간 반복 (12회)</option>
                        <option value={16}>16주간 반복 (한 학기 전체)</option>
                      </select>
                    </div>
                  </div>

                  {/* Recurring Preview List */}
                  <div className="pt-1 border-t border-black/[0.04]">
                    <div className="text-[11px] text-[#6E6E73] mb-1">
                      생성 예정 일정 ({recurringDates.length}회):
                    </div>
                    <div className="flex flex-wrap gap-1 text-[11px] font-mono text-[#1D1D1F]">
                      {recurringDates.map(dStr => {
                        const { dayName: dName } = getDayOfWeekFromDate(dStr);
                        return (
                          <span key={dStr} className="px-2 py-0.5 rounded bg-white border border-black/[0.08] shadow-apple-sm font-medium">
                            {dStr} ({dName})
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Time Range Row */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#0071E3]" /> 시작 시간
                  </label>
                  <select
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] font-mono text-[#1D1D1F]"
                  >
                    {TIME_SLOTS.map(t => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#0071E3]" /> 종료 시간
                  </label>
                  <select
                    value={endTime}
                    onChange={e => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] font-mono text-[#1D1D1F]"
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

              {/* Real-time Collision Alert Banner */}
              {!validation.isValid ? (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-[12px] flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
                  <div>
                    <strong className="font-semibold block mb-0.5">대관 불가 (일정 충돌)</strong>
                    <span>{validation.error}</span>
                  </div>
                </motion.div>
              ) : validation.hasRegularClassWarning ? (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-[12px] flex items-start gap-2.5"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <strong className="font-semibold block mb-0.5">정규 수업 중복 대관 허용 안내</strong>
                    <span>{validation.regularClassWarningMessage}</span>
                  </div>
                </motion.div>
              ) : (
                <div className="p-2.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-700 text-[12px] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {targetDates.length > 1
                      ? `총 ${targetDates.length}회 일정에 대해 등록 시 개별 일정 충돌 여부를 종합 검증합니다.`
                      : '해당 시간대는 정규 수업 및 기존 대관과 겹치지 않는 공실입니다.'}
                  </span>
                </div>
              )}

              {/* Category Selector */}
              <div>
                <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    대관 구분 (성격) <span className="text-red-500">*</span>
                  </span>
                  <span className="text-[11px] font-normal text-[#86868B]">수업, 일반 대관, 시험 중 선택</span>
                </label>
                <div className="grid grid-cols-3 gap-2 p-1 bg-black/[0.04] rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setCategory('수업')}
                    className={`py-2 px-3 rounded-xl text-[12.5px] font-semibold transition-all flex items-center justify-center gap-1.5 ${
                      category === '수업'
                        ? 'bg-emerald-600 text-white shadow-apple-sm'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.03]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${category === '수업' ? 'bg-emerald-200' : 'bg-emerald-500'}`} />
                    수업 (보강/특강)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory('대관')}
                    className={`py-2 px-3 rounded-xl text-[12.5px] font-semibold transition-all flex items-center justify-center gap-1.5 ${
                      category === '대관'
                        ? 'bg-[#0071E3] text-white shadow-apple-sm'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.03]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${category === '대관' ? 'bg-blue-200' : 'bg-[#0071E3]'}`} />
                    일반 대관
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory('시험')}
                    className={`py-2 px-3 rounded-xl text-[12.5px] font-semibold transition-all flex items-center justify-center gap-1.5 ${
                      category === '시험'
                        ? 'bg-purple-600 text-white shadow-apple-sm'
                        : 'text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.03]'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${category === '시험' ? 'bg-purple-200' : 'bg-purple-600'}`} />
                    시험 (중간/기말)
                  </button>
                </div>
              </div>

              {/* Applicant & Approver Row */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-[#86868B]" /> 신청자 성명 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: 홍길동 교수 / 학생회"
                    value={applicant}
                    onChange={e => setApplicant(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-[#0071E3]" /> 승인자 (대관 접수자) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: 학과사무실 김조교 / 학과장"
                    value={approver}
                    onChange={e => setApprover(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                  />
                </div>
              </div>

              {/* Purpose & Contact Row */}
              <div className="grid grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-[#86868B]" /> 대관 목적 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="예: 4학년 졸업설계 크리틱 / 특강"
                    value={purpose}
                    onChange={e => setPurpose(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                  />
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#86868B]" /> 연락처 <span className="text-[#86868B] text-[11px] font-normal">(선택)</span>
                  </label>
                  <input
                    type="text"
                    placeholder="010-0000-0000"
                    value={contact}
                    onChange={e => setContact(e.target.value)}
                    className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
                  />
                </div>
              </div>

              {/* Memo */}
              <div>
                <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5">
                  비고 (참석 인원 및 요청 사항)
                </label>
                <textarea
                  rows={2}
                  placeholder="추가 전달사항이 있는 경우 입력해주세요"
                  value={memo}
                  onChange={e => setMemo(e.target.value)}
                  className="w-full px-3 py-2 text-[13px] bg-white rounded-xl border border-black/[0.1] shadow-apple-sm focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F] resize-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="pt-2 flex items-center justify-between border-t border-black/[0.06]">
                <div className="text-[12px] text-[#6E6E73]">
                  {targetDates.length > 1 && (
                    <span>
                      총 <strong className="text-[#0071E3]">{targetDates.length}회</strong> 일정 동시 등록
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="apple-pressable px-4 py-2 rounded-xl text-[13px] font-medium text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.04] transition-colors"
                  >
                    취소
                  </button>

                  <button
                    type="submit"
                    disabled={
                      (!validation.isValid && dateMode === 'single') ||
                      !applicant.trim() ||
                      !approver.trim() ||
                      !purpose.trim() ||
                      (isCustomRoom && !customRoomName.trim())
                    }
                    className={`apple-pressable px-5 py-2 rounded-xl text-[13px] font-semibold text-white transition-all shadow-apple-sm ${
                      applicant.trim() && approver.trim() && purpose.trim() && (!isCustomRoom || customRoomName.trim())
                        ? 'bg-[#0071E3] hover:bg-[#0077ED] shadow-blue-500/25 cursor-pointer'
                        : 'bg-black/20 cursor-not-allowed shadow-none'
                    }`}
                  >
                    {isEditing ? '수정 내용 저장' : targetDates.length > 1 ? `${targetDates.length}건 일괄 대관 등록` : '대관 등록 확정'}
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
