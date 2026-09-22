import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  AlertTriangle,
  AlertOctagon,
  CheckCircle2,
  Calendar,
  Clock,
  MapPin,
  User,
  ArrowRight,
  BookOpen,
  Check,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { ConflictSummary, ConflictItem, Reservation, Semester } from '../types/reservation';
import { getDayOfWeekFromDate, getDefaultSemester } from '../hooks/useReservationStore';

interface ConflictInspectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string;
  activeSemester: Semester | null;
  conflictSummary: ConflictSummary;
  onSelectReservation: (res: Reservation) => void;
  onToggleAcknowledge: (conflictId: string, options?: { confirmer?: string; reason?: string; title?: string }) => void;
  onAcknowledgeAll: (conflictIds: string[], options?: { confirmer?: string; reason?: string }) => void;
  onDateChange: (date: string) => void;
}

export const ConflictInspectorModal: React.FC<ConflictInspectorModalProps> = ({
  isOpen,
  onClose,
  selectedDate,
  activeSemester,
  conflictSummary,
  onSelectReservation,
  onToggleAcknowledge,
  onAcknowledgeAll,
  onDateChange,
}) => {
  // Default to 'unacknowledged' tab if there are unconfirmed conflicts, else 'all'
  const [statusFilter, setStatusFilter] = useState<'unacknowledged' | 'acknowledged' | 'all'>('unacknowledged');
  const [typeFilter, setTypeFilter] = useState<'all' | 'class_overlap' | 'reservation_collision'>('all');

  // Confirmation with Confirmer & Reason modal state
  const [confirmTarget, setConfirmTarget] = useState<{
    type: 'single' | 'bulk';
    conflictId?: string;
    conflictTitle?: string;
    conflictIds?: string[];
  } | null>(null);

  const [confirmerInput, setConfirmerInput] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('deguan_confirmer_name') || '관리자';
    }
    return '관리자';
  });
  const [reasonInput, setReasonInput] = useState<string>('교수 협의 완료');

  const quickReasons = [
    '교수 협의 완료',
    '행사 우선 배정',
    '보강/시험 일정 조율',
    '대관 일정 수용 가능',
  ];

  const handleStartConfirmSingle = (item: ConflictItem) => {
    if (item.isAcknowledged) {
      // Toggle back to unacknowledged
      onToggleAcknowledge(item.id);
    } else {
      setConfirmTarget({
        type: 'single',
        conflictId: item.id,
        conflictTitle: item.title,
      });
      setReasonInput('교수 협의 완료');
    }
  };

  const handleStartConfirmBulk = () => {
    if (unacknowledgedIds.length === 0) return;
    setConfirmTarget({
      type: 'bulk',
      conflictIds: unacknowledgedIds,
      conflictTitle: `미확인 중복 ${unacknowledgedIds.length}건 일괄 승인`,
    });
    setReasonInput('행사 및 수업 일정 조율 완료');
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmTarget) return;

    const confirmer = confirmerInput.trim() || '관리자';
    const reason = reasonInput.trim() || '관리자 확인 완료';
    if (typeof window !== 'undefined') {
      localStorage.setItem('deguan_confirmer_name', confirmer);
    }

    if (confirmTarget.type === 'single' && confirmTarget.conflictId) {
      onToggleAcknowledge(confirmTarget.conflictId, {
        confirmer,
        reason,
        title: confirmTarget.conflictTitle,
      });
    } else if (confirmTarget.type === 'bulk' && confirmTarget.conflictIds) {
      onAcknowledgeAll(confirmTarget.conflictIds, {
        confirmer,
        reason,
      });
    }

    setConfirmTarget(null);
  };

  const unacknowledgedIds = conflictSummary.items
    .filter(item => !item.isAcknowledged)
    .map(item => item.id);
  const filteredItems = conflictSummary.items.filter(item => {
    if (statusFilter === 'unacknowledged' && item.isAcknowledged) return false;
    if (statusFilter === 'acknowledged' && !item.isAcknowledged) return false;
    if (typeFilter !== 'all' && item.type !== typeFilter) return false;
    return true;
  });

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="conflict-inspector-modal-portal"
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
            className="relative w-full max-w-3xl bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col max-h-[88vh] z-10"
          >
          {/* Header */}
          <div className="px-6 pt-5 pb-4 border-b border-black/[0.06] flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <span className={`p-1.5 rounded-xl ${
                  conflictSummary.unacknowledgedCount > 0
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {conflictSummary.unacknowledgedCount > 0 ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                </span>
                <h2 className="text-[17px] font-semibold text-[#1D1D1F] tracking-tight">
                  학기 중복 대관 및 충돌 검토
                </h2>
                {conflictSummary.unacknowledgedCount > 0 ? (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 rounded-full border border-amber-200">
                    미확인 {conflictSummary.unacknowledgedCount}건
                  </span>
                ) : (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-emerald-50 text-emerald-800 rounded-full border border-emerald-200 flex items-center gap-1">
                    <Check className="w-3 h-3 text-emerald-600" /> 모두 확인 완료
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-1.5 text-[12px] text-[#6E6E73]">
                <span className="text-[#0071E3] font-medium">
                  {conflictSummary.semesterName || activeSemester?.name || getDefaultSemester().name}
                </span>
                <span>•</span>
                <span>
                  학기 전체 중복 <strong>{conflictSummary.totalConflictCount}건</strong>
                  {conflictSummary.todayConflictCount > 0 && (
                    <span className="text-amber-600 font-medium ml-1">
                      (선택일 {selectedDate}에 {conflictSummary.todayConflictCount}건)
                    </span>
                  )}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              className="apple-pressable p-2 rounded-full hover:bg-black/[0.05] text-[#86868B] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Tab & Action Bar */}
          <div className="px-6 py-3 bg-[#F5F5F7]/85 border-b border-black/[0.05] flex flex-wrap items-center justify-between gap-2.5">
            {/* Confirmation Tabs */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex bg-black/[0.06] p-1 rounded-xl">
                <button
                  onClick={() => setStatusFilter('unacknowledged')}
                  className={`apple-pressable px-3 py-1 text-[12px] font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                    statusFilter === 'unacknowledged'
                      ? 'bg-white text-amber-800 shadow-apple-sm font-semibold'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    conflictSummary.unacknowledgedCount > 0 ? 'bg-amber-500' : 'bg-transparent'
                  }`} />
                  미확인 ({conflictSummary.unacknowledgedCount})
                </button>
                <button
                  onClick={() => setStatusFilter('acknowledged')}
                  className={`apple-pressable px-3 py-1 text-[12px] font-medium rounded-lg transition-all flex items-center gap-1.5 ${
                    statusFilter === 'acknowledged'
                      ? 'bg-white text-emerald-800 shadow-apple-sm font-semibold'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  <Check className="w-3 h-3 text-emerald-600" />
                  확인 완료 ({conflictSummary.acknowledgedCount})
                </button>
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`apple-pressable px-3 py-1 text-[12px] font-medium rounded-lg transition-all ${
                    statusFilter === 'all'
                      ? 'bg-white text-[#1D1D1F] shadow-apple-sm font-semibold'
                      : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                  }`}
                >
                  전체 ({conflictSummary.totalConflictCount})
                </button>
              </div>

              {/* Type Filters */}
              <div className="inline-flex bg-black/[0.04] p-0.5 rounded-lg text-[11.5px]">
                <button
                  onClick={() => setTypeFilter('all')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                    typeFilter === 'all' ? 'bg-white text-[#1D1D1F] shadow-sm' : 'text-[#86868B]'
                  }`}
                >
                  전체 유형
                </button>
                <button
                  onClick={() => setTypeFilter('class_overlap')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                    typeFilter === 'class_overlap' ? 'bg-white text-amber-700 shadow-sm font-semibold' : 'text-[#86868B]'
                  }`}
                >
                  수업 중복
                </button>
                <button
                  onClick={() => setTypeFilter('reservation_collision')}
                  className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                    typeFilter === 'reservation_collision' ? 'bg-white text-rose-700 shadow-sm font-semibold' : 'text-[#86868B]'
                  }`}
                >
                  대관 충돌
                </button>
              </div>
            </div>

            {/* Bulk Acknowledge Button */}
            {conflictSummary.unacknowledgedCount > 0 && (
              <button
                onClick={handleStartConfirmBulk}
                className="apple-pressable px-3 py-1 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300/80 rounded-xl text-[12px] font-semibold shadow-apple-sm flex items-center gap-1.5 transition-all"
                title="현재 남아있는 모든 미확인 중복 항목을 일괄 확인 완료 상태로 변경합니다."
              >
                <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[2.5]" />
                <span>미확인 {conflictSummary.unacknowledgedCount}건 일괄 확인 완료</span>
              </button>
            )}
          </div>

          {/* Conflict Items List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-3.5">
            {filteredItems.length === 0 ? (
              <div className="py-14 flex flex-col items-center justify-center text-center">
                {statusFilter === 'unacknowledged' ? (
                  <>
                    <div className="w-14 h-14 rounded-3xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3 shadow-apple-sm">
                      <Sparkles className="w-7 h-7" />
                    </div>
                    <h3 className="text-[16px] font-semibold text-[#1D1D1F]">
                      모든 중복 내역이 확인되었습니다!
                    </h3>
                    <p className="text-[13px] text-[#86868B] mt-1.5 max-w-md">
                      학기 중 발생한 모든 수업 중복 대관 및 일정 충돌을 관리자가 검토하였습니다.
                      상단 탭에서 <strong>'확인 완료'</strong>를 누르면 검토했던 내역들을 열람하실 수 있습니다.
                    </p>
                  </>
                ) : (
                  <>
                    <div className="w-14 h-14 rounded-3xl bg-gray-100 text-gray-500 flex items-center justify-center mb-3">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <h3 className="text-[16px] font-semibold text-[#1D1D1F]">
                      해당 조건의 중복 내역이 없습니다
                    </h3>
                    <p className="text-[13px] text-[#86868B] mt-1.5 max-w-sm">
                      선택하신 필터 조건에 해당하는 충돌 및 중복 항목이 없습니다.
                    </p>
                  </>
                )}
              </div>
            ) : (
              filteredItems.map(item => {
                const { dayName } = getDayOfWeekFromDate(item.date);
                const isSelectedDate = item.date === selectedDate;

                return (
                  <div
                    key={item.id}
                    className={`p-4 rounded-2xl border transition-all ${
                      item.isAcknowledged
                        ? 'bg-slate-50/70 border-black/[0.08] hover:border-black/[0.15] opacity-85'
                        : item.type === 'class_overlap'
                        ? 'bg-amber-50/40 border-amber-200/90 hover:border-amber-300 shadow-sm'
                        : 'bg-rose-50/40 border-rose-200/90 hover:border-rose-300 shadow-sm'
                    }`}
                  >
                    {/* Item Top Bar */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        {/* Type Badge */}
                        <span
                          className={`px-2 py-0.5 text-[11px] font-semibold rounded-md ${
                            item.type === 'class_overlap'
                              ? 'bg-amber-100 text-amber-800 border border-amber-300/60'
                              : 'bg-rose-100 text-rose-800 border border-rose-300/60'
                          }`}
                        >
                          {item.type === 'class_overlap' ? '수업 중복 대관' : '대관 상호 충돌'}
                        </span>

                        {/* Date Badge */}
                        <span className={`flex items-center gap-1 text-[12px] font-semibold px-2 py-0.5 rounded-md border ${
                          isSelectedDate
                            ? 'bg-blue-50 text-[#0071E3] border-blue-200'
                            : 'bg-white text-[#1D1D1F] border-black/[0.08]'
                        }`}>
                          <Calendar className="w-3 h-3 text-[#0071E3]" />
                          {item.date} ({dayName})
                          {isSelectedDate && <span className="ml-0.5 text-[10px] bg-[#0071E3] text-white px-1 rounded">오늘</span>}
                        </span>

                        {/* Room Badge */}
                        <span className="flex items-center gap-1 text-[12px] font-semibold text-[#1D1D1F] bg-white px-2 py-0.5 rounded-md border border-black/[0.08]">
                          <MapPin className="w-3 h-3 text-[#0071E3]" /> {item.roomId}호
                        </span>

                        {/* Time Badge */}
                        <span className="flex items-center gap-1 text-[12px] text-[#6E6E73] font-medium bg-white px-2 py-0.5 rounded-md border border-black/[0.08]">
                          <Clock className="w-3 h-3 text-[#86868B]" /> {item.startTime} ~ {item.endTime}
                        </span>
                      </div>

                      {/* Confirmation Check / Toggle Button */}
                      <button
                        onClick={() => handleStartConfirmSingle(item)}
                        className={`apple-pressable px-2.5 py-1 text-[11.5px] font-semibold rounded-xl border flex items-center gap-1.5 transition-all shadow-apple-sm ${
                          item.isAcknowledged
                            ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-300'
                            : 'bg-white hover:bg-amber-50 text-amber-800 border-amber-300/80 hover:border-amber-400'
                        }`}
                        title={item.isAcknowledged ? '클릭 시 다시 미확인 상태로 되돌립니다.' : '클릭 시 확인한 중복으로 처리합니다.'}
                      >
                        {item.isAcknowledged ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>확인 완료됨</span>
                            <RotateCcw className="w-3 h-3 text-emerald-600 opacity-60 ml-0.5" />
                          </>
                        ) : (
                          <>
                            <span className="w-3.5 h-3.5 rounded border border-amber-400 bg-white flex items-center justify-center text-[10px] text-amber-700">✓</span>
                            <span>확인 완료로 체크</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* Title & Description */}
                    <div className="mt-2.5">
                      <h4 className="text-[14px] font-semibold text-[#1D1D1F]">
                        {item.title}
                      </h4>
                      <p className="text-[12px] text-[#48484A] mt-1 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    {/* Confirmed Details Badge (확인자 & 사유) */}
                    {item.isAcknowledged && (
                      <div className="mt-2.5 px-3 py-1.5 bg-emerald-50/90 rounded-xl border border-emerald-200 flex items-center justify-between text-[11.5px] text-emerald-900">
                        <div className="flex items-center gap-2 flex-wrap">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span><strong>확인자:</strong> {item.confirmer || '관리자'}</span>
                          <span className="text-emerald-300">|</span>
                          <span><strong>사유:</strong> {item.reason || '사유 미입력'}</span>
                        </div>
                        {item.acknowledgedAt && (
                          <span className="text-[10.5px] text-emerald-700/80 font-mono shrink-0 ml-2">
                            {item.acknowledgedAt.slice(0, 16).replace('T', ' ')}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Colliding Class Box */}
                    {item.regularClass && (
                      <div className="mt-2.5 p-2.5 bg-white rounded-xl border border-black/[0.06] flex items-center justify-between text-[11.5px]">
                        <div className="flex items-center gap-2">
                          <BookOpen className="w-3.5 h-3.5 text-amber-600" />
                          <span className="font-semibold text-[#1D1D1F]">
                            정규 수업: {item.regularClass.courseName}
                          </span>
                          <span className="text-[#86868B]">
                            ({item.regularClass.startTime} ~ {item.regularClass.endTime})
                          </span>
                        </div>
                        <div className="flex items-center gap-1 text-[#6E6E73]">
                          <User className="w-3 h-3" />
                          <span>{item.regularClass.professor || '담당교수'}</span>
                        </div>
                      </div>
                    )}

                    {/* Colliding Reservation Box */}
                    {item.collidingReservation && (
                      <div className="mt-2.5 p-2.5 bg-white rounded-xl border border-rose-200/80 flex items-center justify-between text-[11.5px]">
                        <div className="flex items-center gap-2">
                          <AlertOctagon className="w-3.5 h-3.5 text-rose-600" />
                          <span className="font-semibold text-[#1D1D1F]">
                            상대 대관: [{item.collidingReservation.applicant}] {item.collidingReservation.purpose}
                          </span>
                          <span className="text-[#86868B]">
                            ({item.collidingReservation.startTime} ~ {item.collidingReservation.endTime})
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            onDateChange(item.date);
                            onClose();
                            onSelectReservation(item.collidingReservation!);
                          }}
                          className="apple-pressable text-[11px] text-[#0071E3] font-semibold hover:underline"
                        >
                          상대 대관 보기
                        </button>
                      </div>
                    )}

                    {/* Card Actions Footer */}
                    <div className="mt-3 pt-2.5 border-t border-black/[0.05] flex items-center justify-between text-[11.5px]">
                      <span className="text-[#86868B]">
                        {item.reservation?.approver ? `승인자: ${item.reservation.approver}` : ''}
                      </span>

                      <div className="flex items-center gap-2">
                        {/* Go to Date Button */}
                        <button
                          onClick={() => {
                            onDateChange(item.date);
                            onClose();
                          }}
                          className="apple-pressable text-[#0071E3] font-medium hover:underline flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-black/[0.08] shadow-apple-sm"
                        >
                          <Calendar className="w-3 h-3" />
                          <span>{item.date} 시간표로 이동</span>
                        </button>

                        {/* Reservation Detail Button */}
                        {item.reservation && (
                          <button
                            onClick={() => {
                              onDateChange(item.date);
                              onClose();
                              onSelectReservation(item.reservation!);
                            }}
                            className="apple-pressable font-semibold text-[#0071E3] hover:underline flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-black/[0.08] shadow-apple-sm"
                          >
                            <span>대관 상세 보기</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-3 bg-[#F5F5F7] border-t border-black/[0.06] flex items-center justify-between text-[12px] text-[#86868B]">
            <span>
              💡 확인 완료된 중복 항목은 상단 바에서 '확인 완료' 상태로 집계되며, 언제든지 다시 미확인 상태로 전환할 수 있습니다.
            </span>
            <button
              onClick={onClose}
              className="apple-pressable px-4 py-1.5 rounded-xl bg-white border border-black/[0.1] text-[#1D1D1F] font-medium shadow-apple-sm hover:bg-black/[0.02] transition-colors"
            >
              닫기
            </button>
          </div>

          {/* Confirmer & Reason Input Sub-Dialog */}
          <AnimatePresence>
            {confirmTarget && (
              <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 10 }}
                  transition={{ duration: 0.15 }}
                  className="w-full max-w-md bg-white rounded-2xl shadow-apple-modal border border-black/[0.1] overflow-hidden p-6"
                >
                  <div className="flex items-center justify-between pb-3 border-b border-black/[0.06]">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-[15px] font-bold text-[#1D1D1F]">
                          {confirmTarget.type === 'bulk' ? '중복 대관 일괄 확인' : '중복 대관 승인 확인'}
                        </h3>
                        <p className="text-[11.5px] text-[#86868B] truncate max-w-[260px]">
                          {confirmTarget.conflictTitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(null)}
                      className="p-1 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-black/5"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <form onSubmit={handleConfirmSubmit} className="mt-4 space-y-4">
                    <div>
                      <label className="block text-[12px] font-semibold text-[#1D1D1F] mb-1">
                        확인자 (관리자 성명) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={confirmerInput}
                        onChange={e => setConfirmerInput(e.target.value)}
                        placeholder="확인자 이름 (예: 건축학과 관리자)"
                        className="w-full px-3 py-2 text-[13px] rounded-xl border border-black/[0.15] bg-[#F9F9FB] focus:bg-white focus:border-[#0071E3] focus:ring-2 focus:ring-[#0071E3]/20 outline-none transition-all"
                      />
                    </div>

                    <div>
                      <label className="block text-[12px] font-semibold text-[#1D1D1F] mb-1">
                        확인 사유 (감사 로그에 영구 기록됩니다)
                      </label>
                      {/* Quick Reason Chips */}
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {quickReasons.map(r => (
                          <button
                            type="button"
                            key={r}
                            onClick={() => setReasonInput(r)}
                            className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all ${
                              reasonInput === r
                                ? 'bg-[#0071E3] text-white border-[#0071E3] font-semibold'
                                : 'bg-black/[0.03] hover:bg-black/[0.06] text-[#48484A] border-black/[0.08]'
                            }`}
                          >
                            {r}
                          </button>
                        ))}
                      </div>
                      <textarea
                        rows={2}
                        value={reasonInput}
                        onChange={e => setReasonInput(e.target.value)}
                        placeholder="사유를 입력하거나 위의 빠른 추천 사유를 선택하세요."
                        className="w-full px-3 py-2 text-[13px] rounded-xl border border-black/[0.15] bg-[#F9F9FB] focus:bg-white focus:border-[#0071E3] focus:ring-2 focus:ring-[#0071E3]/20 outline-none transition-all resize-none"
                      />
                    </div>

                    <div className="pt-2 flex items-center justify-end gap-2 border-t border-black/[0.06]">
                      <button
                        type="button"
                        onClick={() => setConfirmTarget(null)}
                        className="px-3.5 py-1.5 rounded-xl text-[12.5px] font-medium text-[#6E6E73] hover:bg-black/[0.05]"
                      >
                        취소
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-xl text-[12.5px] font-semibold bg-[#0071E3] hover:bg-[#0077ED] text-white shadow-apple-sm transition-all flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>확인 완료 및 로그 기록</span>
                      </button>
                    </div>
                  </form>
                </motion.div>
              </div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  );
};

