import React from 'react';
import { motion } from 'framer-motion';
import { Clock, User, AlertTriangle, Phone, FileText, CheckCircle2, UserCheck, Calendar } from 'lucide-react';
import { Reservation, RegularClass } from '../types/reservation';
import { formatDateTime } from '../utils/dateTime';

interface ReservationTooltipProps {
  reservation: Reservation;
  fixedClass?: RegularClass;
  hasConflict?: boolean;
  isAdmin?: boolean;
  position?: 'above' | 'below';
}

export const ReservationTooltip: React.FC<ReservationTooltipProps> = ({
  reservation,
  fixedClass,
  hasConflict,
  isAdmin = false,
  position = 'above',
}) => {
  const isAbove = position === 'above';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98, x: '-50%' }}
      animate={{ opacity: 1, scale: 1, x: '-50%' }}
      exit={{ opacity: 0, scale: 0.98, x: '-50%' }}
      transition={{
        duration: 0.12,
        ease: 'easeOut',
      }}
      className={`absolute left-1/2 z-50 pointer-events-none w-72 p-3.5 rounded-2xl bg-white shadow-[0_16px_48px_rgba(0,0,0,0.22)] border border-slate-200 text-left text-[#1D1D1F] overflow-hidden ${
        isAbove ? 'bottom-[calc(100%+8px)]' : 'top-[calc(100%+8px)]'
      }`}
    >
      {/* Top Badge & Time */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
          {hasConflict ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300">
              <AlertTriangle className="w-2.5 h-2.5 text-amber-700" /> 수업 중복 대관
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-[#0071E3] border border-blue-200/60">
              <CheckCircle2 className="w-2.5 h-2.5" /> 대관 완료
            </span>
          )}
          {reservation.category === '시험' && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-purple-100 text-purple-700 border border-purple-200">
              시험
            </span>
          )}
          {reservation.category === '수업' && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 border border-emerald-200">
              수업
            </span>
          )}
        </div>
        <span className="text-[10px] text-[#86868B] font-mono flex items-center gap-1 shrink-0">
          <Clock className="w-2.5 h-2.5" /> {reservation.startTime} ~ {reservation.endTime}
        </span>
      </div>

      {/* Purpose (Title) */}
      <div className="text-[13px] font-bold text-[#1D1D1F] leading-tight mb-2">
        {reservation.purpose}
      </div>

      {/* Applicant & Approver & Contact Details (Sanitized in public mode) */}
      <div className="flex flex-col gap-1.5 text-[11px] text-[#6E6E73] border-t border-black/5 pt-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-[#86868B]" />
            <span>
              신청자:{' '}
              <strong className="text-[#1D1D1F] font-semibold">
                {isAdmin ? reservation.applicant : (reservation.applicant || '대관 완료 (비공개)')}
              </strong>
            </span>
          </div>
          {isAdmin && reservation.approver && (
            <div className="flex items-center gap-1 text-[#0071E3] bg-blue-50 px-1.5 py-0.5 rounded-md border border-blue-200/50">
              <UserCheck className="w-3 h-3" />
              <span>승인: <strong>{reservation.approver}</strong></span>
            </div>
          )}
        </div>

        {isAdmin && reservation.contact && (
          <div className="flex items-center gap-1.5">
            <Phone className="w-3.5 h-3.5 text-[#86868B]" />
            <span>연락처: {reservation.contact}</span>
          </div>
        )}

        {isAdmin && reservation.memo && (
          <div className="flex items-start gap-1.5 text-[10.5px] text-[#86868B] bg-black/[0.03] p-1.5 rounded-lg mt-0.5">
            <FileText className="w-3 h-3 text-[#86868B] shrink-0 mt-0.5" />
            <span className="line-clamp-2">{reservation.memo}</span>
          </div>
        )}

        {isAdmin && reservation.createdAt && (
          <div className="flex items-center gap-1.5 text-[10.5px] text-[#86868B] bg-black/[0.02] px-2 py-1 rounded-lg mt-0.5">
            <Calendar className="w-3 h-3 text-[#0071E3] shrink-0" />
            <span>접수 일시: <strong className="text-[#1D1D1F] font-semibold">{formatDateTime(reservation.createdAt)}</strong></span>
          </div>
        )}
      </div>

      {/* Underlying Regular Class warning box if present */}
      {fixedClass && (
        <div className="mt-2 p-2 bg-amber-50 rounded-xl border border-amber-200 text-[11px] space-y-0.5">
          <div className="flex items-center gap-1 font-semibold text-amber-900">
            <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
            <span>정규 수업 위 중복 대관</span>
          </div>
          <div className="text-[10.5px] text-amber-800 flex items-center justify-between">
            <span className="font-medium">{fixedClass.courseName}</span>
            <span>({fixedClass.startTime}~{fixedClass.endTime})</span>
          </div>
          <div className="text-[10px] text-amber-700">
            담당: {fixedClass.professor || '교수'}
          </div>
        </div>
      )}

      {/* Click hint footer */}
      <div className="mt-2 pt-1.5 border-t border-black/5 text-[10px] text-[#A1A1A6] text-center">
        {isAdmin ? '클릭 시 상세 확인 및 대관 수정' : '대관 확정 일정 (조회 모드)'}
      </div>

      {/* Beak / Caret */}
      <div
        style={{ left: 'calc(50% - 5px)' }}
        className={`absolute w-2.5 h-2.5 bg-white rotate-45 border-slate-200 ${
          isAbove
            ? 'top-full border-r border-b -mt-1'
            : 'bottom-full border-l border-t -mb-1'
        }`}
      />
    </motion.div>
  );
};
