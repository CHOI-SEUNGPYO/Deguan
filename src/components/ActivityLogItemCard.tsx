import React from 'react';
import {
  Trash2,
  CheckCircle2,
  Edit3,
  UploadCloud,
  User,
  Globe,
  FileText,
} from 'lucide-react';
import { ActivityLog } from '../types/reservation';

interface ActivityLogItemCardProps {
  log: ActivityLog;
}

export const getActionLabel = (action: string): string => {
  switch (action) {
    case 'RESERVATION_CREATE': return '대관 승인';
    case 'RESERVATION_UPDATE': return '대관 수정';
    case 'RESERVATION_DELETE': return '대관 취소';
    case 'RESERVATION_BATCH_CREATE':
    case 'BATCH_RESERVATION_CREATE': return '대관 일괄';
    case 'ROOM_CREATE': return '강의실 추가';
    case 'ROOM_UPDATE': return '강의실 수정';
    case 'ROOM_DELETE': return '강의실 삭제';
    case 'CLASS_CREATE': return '수업 추가';
    case 'CLASS_UPDATE': return '수업 수정';
    case 'CLASS_DELETE': return '수업 삭제';
    case 'CLASS_DELETE_ALL':
    case 'CLASSES_DELETE_ALL': return '시간표 초기화';
    case 'TIMETABLE_IMPORT':
    case 'TIMETABLE_BATCH_IMPORT': return '시간표 등록';
    case 'CONFLICT_ACKNOWLEDGE': return '중복 승인';
    case 'CONFLICT_UNACKNOWLEDGE': return '승인 해제';
    case 'PASSWORD_CHANGE': return '비번 변경';
    case 'SETUP_PASSWORD': return '초기 비번';
    case 'SYSTEM_CONFIG_UPDATE': return '설정 변경';
    default: return action;
  }
};

export const getActionBadge = (action: string) => {
  if (action === 'CONFLICT_ACKNOWLEDGE') {
    return {
      icon: <CheckCircle2 className="w-3 h-3" />,
      bg: 'bg-emerald-50 text-emerald-800 border-emerald-300',
    };
  }
  if (action === 'CONFLICT_UNACKNOWLEDGE') {
    return {
      icon: <Trash2 className="w-3 h-3" />,
      bg: 'bg-amber-50 text-amber-800 border-amber-300',
    };
  }
  const isDelete = action.includes('DELETE') || action.includes('취소') || action.includes('삭제') || action.includes('초기화');
  if (isDelete) {
    return {
      icon: <Trash2 className="w-3 h-3" />,
      bg: 'bg-red-50 text-red-600 border-red-200/80',
    };
  }
  const isCreate = action.includes('CREATE') || action.includes('승인') || action.includes('생성') || action.includes('추가');
  if (isCreate) {
    return {
      icon: <CheckCircle2 className="w-3 h-3" />,
      bg: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    };
  }
  const isUpdate = action.includes('UPDATE') || action.includes('수정') || action.includes('변경');
  if (isUpdate) {
    return {
      icon: <Edit3 className="w-3 h-3" />,
      bg: 'bg-blue-50 text-[#0071E3] border-blue-200/80',
    };
  }
  const isBatch = action.includes('BATCH') || action.includes('IMPORT') || action.includes('일괄') || action.includes('가져오기');
  if (isBatch) {
    return {
      icon: <UploadCloud className="w-3 h-3" />,
      bg: 'bg-purple-50 text-purple-700 border-purple-200/80',
    };
  }
  return {
    icon: <FileText className="w-3 h-3" />,
    bg: 'bg-gray-50 text-gray-700 border-gray-200',
  };
};

export const formatLogTimestamp = (ts: string): string => {
  try {
    const d = new Date(ts);
    if (isNaN(d.getTime())) return ts;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${y}-${m}-${day} ${hh}:${mm}:${ss}`;
  } catch {
    return ts;
  }
};

export const ActivityLogItemCard: React.FC<ActivityLogItemCardProps> = ({ log }) => {
  const badge = getActionBadge(log.action);
  const isCanceled = log.action.includes('DELETE') || log.action.includes('취소');
  const reason = log.details?.reason || log.details?.cancelReason;

  // Build a concise, rich single-line description
  let summary = log.targetTitle || '작업 내역';
  if (log.details?.canceledReservation) {
    const c = log.details.canceledReservation;
    summary = `${c.roomId}호 취소 · 신청자: ${c.applicant || '-'}${c.purpose ? ` (${c.purpose})` : ''} · ${c.date} ${c.startTime}~${c.endTime}`;
  } else if (log.action === 'CONFLICT_ACKNOWLEDGE') {
    const confName = log.details?.confirmer ? ` · 확인자: ${log.details.confirmer}` : '';
    const reasonPart = log.details?.reason ? ` · 사유: ${log.details.reason}` : '';
    summary = `${log.targetTitle}${confName}${reasonPart}`;
  }

  const tooltipText = [
    `[${getActionLabel(log.action)}] ${summary}`,
    reason ? `사유: ${reason}` : null,
    `처리자: ${log.operator || '관리자'}`,
    `접속 IP: ${log.ipAddress || '127.0.0.1'}`,
    `일시: ${formatLogTimestamp(log.timestamp)}`,
  ].filter(Boolean).join(' | ');

  return (
    <div
      title={tooltipText}
      className={`px-6 py-2.5 flex items-center gap-3 text-[12.5px] transition-colors hover:bg-[#0071E3]/[0.03] select-text ${
        isCanceled ? 'bg-red-500/[0.015]' : ''
      }`}
    >
      {/* 1. Timestamp */}
      <div className="w-36 shrink-0 font-mono text-[11.5px] text-[#86868B]">
        {formatLogTimestamp(log.timestamp)}
      </div>

      {/* 2. Badge */}
      <div className="w-28 shrink-0 flex items-center">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border max-w-full overflow-hidden ${badge.bg}`}
        >
          <span className="shrink-0">{badge.icon}</span>
          <span className="truncate">{getActionLabel(log.action)}</span>
        </span>
      </div>

      {/* 3. Single-line Description */}
      <div className="flex-1 min-w-0 flex items-center gap-2">
        <span className="font-semibold text-[#1D1D1F] truncate">
          {summary}
        </span>
        {reason && (
          <span className="shrink-0 text-[11px] px-2 py-0.5 rounded-md bg-red-50 text-red-600 border border-red-200/60 font-medium truncate max-w-[240px]">
            사유: {reason}
          </span>
        )}
        {log.category && (
          <span className="shrink-0 text-[10.5px] px-1.5 py-0.2 rounded bg-black/[0.04] text-[#86868B]">
            {log.category}
          </span>
        )}
      </div>

      {/* 4. Operator */}
      <div className="w-24 shrink-0 flex items-center gap-1 text-[12px] font-medium text-[#1D1D1F] truncate" title={log.operator || '관리자'}>
        <User className="w-3.5 h-3.5 text-[#0071E3] shrink-0" />
        <span className="truncate">{log.operator || '관리자'}</span>
      </div>

      {/* 5. IP Address */}
      <div className="w-28 shrink-0 flex items-center gap-1 font-mono text-[11.5px] text-[#86868B] truncate" title={log.ipAddress || '127.0.0.1'}>
        <Globe className="w-3.5 h-3.5 text-[#86868B]/80 shrink-0" />
        <span className="truncate">{log.ipAddress || '127.0.0.1'}</span>
      </div>
    </div>
  );
};
