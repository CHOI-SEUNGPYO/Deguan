import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Calendar, Clock, MapPin, User, UserCheck, FileText, Trash2, AlertTriangle, BookOpen, Edit3 } from 'lucide-react';
import { Reservation, Room, RegularClass } from '../types/reservation';
import { getDayOfWeekFromDate, timeToMinutes, isTimeOverlapping } from '../hooks/useReservationStore';

interface BookingDetailModalProps {
  isOpen: boolean;
  reservation: Reservation | null;
  rooms: Room[];
  regularClasses?: RegularClass[];
  onClose: () => void;
  onCancelReservation: (reservationId: string, options?: { canceledBy?: string; reason?: string }) => void;
  onEditReservation?: (reservation: Reservation) => void;
  isAdmin?: boolean;
}

export const BookingDetailModal: React.FC<BookingDetailModalProps> = ({
  isOpen,
  reservation,
  rooms,
  regularClasses = [],
  onClose,
  onCancelReservation,
  onEditReservation,
  isAdmin = true,
}) => {
  const [isConfirmingCancel, setIsConfirmingCancel] = React.useState(false);
  const [canceledBy, setCanceledBy] = React.useState('');
  const [selectedReason, setSelectedReason] = React.useState('신청자 본인 취소 요청');
  const [customReason, setCustomReason] = React.useState('');

  const handleModalClose = () => {
    setIsConfirmingCancel(false);
    setCanceledBy('');
    setSelectedReason('신청자 본인 취소 요청');
    setCustomReason('');
    onClose();
  };

  React.useEffect(() => {
    if (isOpen) {
      setIsConfirmingCancel(false);
      setCanceledBy('');
      setSelectedReason('신청자 본인 취소 요청');
      setCustomReason('');
    }
  }, [isOpen, reservation?.id]);

  if (!reservation) return null;

  const room = rooms.find(r => r.id === reservation.roomId);
  const { dayName, dayIndex } = getDayOfWeekFromDate(reservation.date);

  const overlappingClass = regularClasses.find(
    c =>
      c.roomId === reservation.roomId &&
      (c.day === dayName || c.dayOfWeek === dayIndex) &&
      isTimeOverlapping(reservation.startTime, reservation.endTime, c.startTime, c.endTime)
  );

  const durationMinutes = timeToMinutes(reservation.endTime) - timeToMinutes(reservation.startTime);
  const hours = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  const durationLabel = hours > 0
    ? (mins > 0 ? `${hours}시간 ${mins}분` : `${hours}시간`)
    : `${mins}분`;

  const handleConfirmCancel = () => {
    const finalReason = selectedReason === '기타 직접 입력' 
      ? (customReason.trim() || '기타 사유')
      : selectedReason;
    onCancelReservation(reservation.id, {
      canceledBy: canceledBy.trim() || '관리자',
      reason: finalReason,
    });
    handleModalClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="booking-detail-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop Dimming Scrim */}
          <div
            onClick={handleModalClose}
            className="fixed inset-0 bg-black/40"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col z-10 p-6"
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-3 border-b border-black/[0.06]">
              <div>
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                      isConfirmingCancel
                        ? 'bg-red-50 text-red-600 border border-red-200'
                        : 'bg-[#0071E3]/10 text-[#0071E3]'
                    }`}
                  >
                    {isConfirmingCancel ? '대관 취소 확인' : '대관 예약 내역'}
                  </span>
                  {reservation.category === '수업' && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      수업
                    </span>
                  )}
                  {reservation.category === '시험' && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                      시험
                    </span>
                  )}
                  {(!reservation.category || reservation.category === '대관') && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#0071E3] border border-blue-200">
                      일반 대관
                    </span>
                  )}
                </div>
                <h2 className="text-[18px] font-bold text-[#1D1D1F] tracking-tight">
                  {isConfirmingCancel ? '예약을 취소하시겠습니까?' : reservation.purpose}
                </h2>
              </div>

              <button
                onClick={handleModalClose}
                className="apple-pressable p-2 rounded-full hover:bg-black/5 text-[#86868B] hover:text-[#1D1D1F] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cancellation Form View */}
            {isConfirmingCancel ? (
              <div className="mt-4 space-y-4 text-[13px]">
                {/* Target Reservation Summary */}
                <div className="p-3.5 rounded-2xl bg-red-50/70 border border-red-200/80 text-red-900">
                  <div className="font-semibold text-[14px] text-red-950 flex items-center gap-1.5 mb-1">
                    <Trash2 className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{room ? room.name : `${reservation.roomId}호`} · [{reservation.category || '대관'}] {reservation.purpose}</span>
                  </div>
                  <div className="text-[12px] text-red-800 space-y-0.5">
                    <div>신청자: <strong>{reservation.applicant}</strong> {reservation.contact ? `(${reservation.contact})` : ''}</div>
                    <div>일시: <strong>{reservation.date} ({dayName}) {reservation.startTime} ~ {reservation.endTime}</strong> ({durationLabel})</div>
                  </div>
                </div>

                {/* Operator Input */}
                <div>
                  <label className="block text-[12px] font-semibold text-[#1D1D1F] mb-1.5">
                    취소 처리자 (관리자 성명) <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <UserCheck className="w-4 h-4 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={canceledBy}
                      onChange={e => setCanceledBy(e.target.value)}
                      placeholder="예: 관리자 홍길동"
                      className="w-full pl-9 pr-3.5 py-2 rounded-xl bg-black/[0.04] border border-black/10 focus:border-[#0071E3] focus:bg-white focus:outline-none text-[13px] text-[#1D1D1F] transition-all"
                    />
                  </div>
                </div>

                {/* Cancel Reason */}
                <div>
                  <label className="block text-[12px] font-semibold text-[#1D1D1F] mb-1.5">
                    취소 사유 선택 <span className="text-red-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 mb-2">
                    {[
                      '신청자 본인 취소 요청',
                      '일정 변경/재신청',
                      '강의실 정기 점검/공사',
                      '학부 공식 행사 우선',
                      '기타 직접 입력',
                    ].map(reason => (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setSelectedReason(reason)}
                        className={`text-left px-2.5 py-1.5 rounded-lg text-[11.5px] font-medium border transition-all ${
                          selectedReason === reason
                            ? 'bg-[#0071E3]/10 border-[#0071E3] text-[#0071E3] font-semibold'
                            : 'bg-black/[0.02] border-black/10 hover:bg-black/[0.05] text-[#6E6E73]'
                        } ${reason === '기타 직접 입력' ? 'col-span-2' : ''}`}
                      >
                        {reason}
                      </button>
                    ))}
                  </div>

                  {selectedReason === '기타 직접 입력' && (
                    <input
                      type="text"
                      value={customReason}
                      onChange={e => setCustomReason(e.target.value)}
                      placeholder="구체적인 취소 사유를 입력하세요"
                      className="w-full px-3.5 py-2 rounded-xl bg-black/[0.04] border border-black/10 focus:border-[#0071E3] focus:bg-white focus:outline-none text-[12.5px] text-[#1D1D1F] transition-all"
                      autoFocus
                    />
                  )}
                </div>

                {/* Audit Guarantee Note */}
                <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/80 text-[11.5px] text-blue-900 leading-relaxed">
                  <div className="font-semibold text-blue-950 mb-0.5 flex items-center gap-1">
                    <span>🔒 작업 감사 로그 영구 보존 안내</span>
                  </div>
                  취소된 대관의 원본 정보(신청자, 연락처, 목적, 시간대)와 취소 사유, 처리자 성명, 접속 IP가 [작업 감사 로그]에 영구 보존되어 언제든 열람할 수 있습니다.
                </div>

                {/* Cancel Actions */}
                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsConfirmingCancel(false);
                      setCanceledBy('');
                    }}
                    className="apple-pressable px-4 py-2 rounded-xl text-[13px] font-semibold bg-black/[0.06] hover:bg-black/[0.1] text-[#1D1D1F] transition-colors"
                  >
                    돌아가기
                  </button>

                  <button
                    type="button"
                    onClick={handleConfirmCancel}
                    className="apple-pressable flex items-center gap-1.5 px-4 py-2 rounded-xl text-[13px] font-semibold text-white bg-red-600 hover:bg-red-700 shadow-apple-sm transition-all"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>취소 확정 및 삭제</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Content Details View */
              <>
                <div className="mt-4 space-y-3.5 text-[13px]">
                  {/* Room & Capacity */}
                  <div className="flex items-start gap-3 p-3 rounded-2xl bg-black/[0.03]">
                    <MapPin className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-[#1D1D1F]">
                        {room ? `${room.name} (${room.building} ${room.floor}층)` : `${reservation.roomId}호`}
                      </div>
                      <div className="text-[12px] text-[#6E6E73] mt-0.5">
                        {room ? `수용인원 ${room.capacity}석 · ${room.type}` : '호실 상세 정보'}
                      </div>
                    </div>
                  </div>

                  {/* Date & Time */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-2xl bg-black/[0.03] flex items-center gap-2.5">
                      <Calendar className="w-4 h-4 text-[#0071E3] shrink-0" />
                      <div>
                        <div className="text-[11px] text-[#86868B]">대관 일자</div>
                        <div className="font-semibold text-[#1D1D1F]">
                          {reservation.date} ({dayName})
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-black/[0.03] flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-[#0071E3] shrink-0" />
                      <div>
                        <div className="text-[11px] text-[#86868B]">시간 ({durationLabel})</div>
                        <div className="font-semibold text-[#1D1D1F] font-mono">
                          {reservation.startTime} ~ {reservation.endTime}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Applicant Info */}
                  <div className="p-3 rounded-2xl bg-black/[0.03] flex items-start gap-2.5">
                    <User className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] text-[#86868B]">신청자</div>
                      <div className="font-semibold text-[#1D1D1F]">
                        {reservation.applicant}
                        {reservation.contact && (
                          <span className="font-normal text-[#6E6E73] ml-2">
                            ({reservation.contact})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Approver Info */}
                  {reservation.approver && (
                    <div className="p-3 rounded-2xl bg-black/[0.03] flex items-start gap-2.5">
                      <UserCheck className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-[#86868B]">승인자 (대관 접수자)</div>
                        <div className="font-semibold text-[#1D1D1F]">
                          {reservation.approver}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Overlapping Regular Class Notice */}
                  {overlappingClass && (
                    <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200/80 flex items-start gap-2.5 text-[12px] text-amber-900">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <strong className="font-semibold block mb-0.5 text-amber-900">
                          정규 수업 중복 편성 안내
                        </strong>
                        <div className="flex items-center gap-1.5 text-amber-800">
                          <BookOpen className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            <strong>[{overlappingClass.courseName}]</strong> ({overlappingClass.startTime}~{overlappingClass.endTime}, {overlappingClass.professor || '교수'} 담당)
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Raw Record / Memo */}
                  {(reservation.memo || reservation.rawText) && (
                    <div className="p-3 rounded-2xl bg-black/[0.03] flex items-start gap-2.5">
                      <FileText className="w-4 h-4 text-[#86868B] shrink-0 mt-0.5" />
                      <div className="min-w-0 flex-1 text-[12px] text-[#6E6E73] leading-relaxed break-words">
                        <div className="text-[11px] text-[#86868B] mb-0.5">기록 메모 / 원본 내용</div>
                        {reservation.memo || reservation.rawText}
                      </div>
                    </div>
                  )}
                </div>

                {/* Normal Actions */}
                <div className="mt-6 pt-3.5 border-t border-black/[0.06] flex items-center justify-between">
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCanceledBy('');
                        setIsConfirmingCancel(true);
                      }}
                      className="apple-pressable flex items-center gap-1.5 px-3 py-2 rounded-xl text-[13px] font-medium text-red-600 hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>대관 취소</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  <div className="flex items-center gap-2">
                    {isAdmin && onEditReservation && (
                      <button
                        type="button"
                        onClick={() => {
                          onEditReservation(reservation);
                          handleModalClose();
                        }}
                        className="apple-pressable flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[13px] font-semibold text-[#0071E3] bg-[#0071E3]/10 hover:bg-[#0071E3]/15 transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>대관 수정</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleModalClose}
                      className="apple-pressable px-5 py-2 rounded-xl text-[13px] font-semibold bg-black/[0.06] hover:bg-black/[0.1] text-[#1D1D1F] transition-colors"
                    >
                      닫기
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
