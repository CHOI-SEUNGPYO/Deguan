import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  History,
  Search,
  RefreshCw,
  FileText,
  Download,
  Clock,
  User,
  Globe,
} from 'lucide-react';
import { ActivityLog } from '../types/reservation';
import { apiGetActivityLogs } from '../services/api';
import { ActivityLogItemCard } from './ActivityLogItemCard';

interface ActivityLogModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type LogCategoryFilter = '전체' | '대관' | '강의실' | '시간표' | '시스템';

export const ActivityLogModal: React.FC<ActivityLogModalProps> = ({ isOpen, onClose }) => {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [selectedCategory, setSelectedCategory] = useState<LogCategoryFilter>('전체');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await apiGetActivityLogs({ limit: 300 });
      setLogs(data);
    } catch (err) {
      console.error('Failed to load activity logs:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchLogs();
    }
  }, [isOpen, fetchLogs]);

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      if (selectedCategory !== '전체') {
        if (selectedCategory === '시스템') {
          if (!['시스템', '보안', '설정'].includes(log.category)) return false;
        } else if (log.category !== selectedCategory) {
          return false;
        }
      }

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const inTitle = (log.targetTitle || '').toLowerCase().includes(query);
        const inAction = (log.action || '').toLowerCase().includes(query);
        const inOperator = (log.operator || '').toLowerCase().includes(query);
        const inIp = (log.ipAddress || '').toLowerCase().includes(query);
        const inDetails = log.details ? JSON.stringify(log.details).toLowerCase().includes(query) : false;
        return inTitle || inAction || inOperator || inIp || inDetails;
      }

      return true;
    });
  }, [logs, selectedCategory, searchQuery]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { 전체: logs.length, 대관: 0, 강의실: 0, 시간표: 0, 시스템: 0 };
    for (const log of logs) {
      if (log.category === '대관') counts.대관++;
      else if (log.category === '강의실') counts.강의실++;
      else if (log.category === '시간표') counts.시간표++;
      else if (['시스템', '보안', '설정'].includes(log.category)) counts.시스템++;
    }
    return counts;
  }, [logs]);

  const handleExportJson = () => {
    const jsonStr = JSON.stringify(filteredLogs, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `activity_logs_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="activity-log-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
        >
          {/* Backdrop Scrim */}
          <div onClick={onClose} className="fixed inset-0 bg-black/40 backdrop-blur-sm" />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="relative w-full max-w-4xl h-[88vh] max-h-[860px] bg-white rounded-3xl shadow-apple-modal border border-black/10 flex flex-col text-[#1D1D1F] overflow-hidden z-10"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.06] bg-[#FBFBFD]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#0071E3] to-[#47A3FF] flex items-center justify-center text-white shadow-apple-sm shadow-blue-500/20 shrink-0">
                  <History className="w-5 h-5 stroke-[2.2]" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[17px] font-bold text-[#1D1D1F] tracking-tight">
                      작업 감사 로그 (Activity & Audit Logs)
                    </h2>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#0071E3] border border-blue-200/80">
                      실시간 보존됨
                    </span>
                  </div>
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    대관 승인·수정·취소, 강의실, 시간표, 접속 IP 등 모든 작업 이력과 취소 원본 데이터가 영구 보존됩니다.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={fetchLogs}
                  disabled={isLoading}
                  title="로그 목록 새로고침"
                  className="apple-pressable p-2 rounded-xl text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/5 transition-colors disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#0071E3]' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="apple-pressable p-2 rounded-full hover:bg-black/5 text-[#86868B] hover:text-[#1D1D1F] transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="px-6 py-3 border-b border-black/[0.06] bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
              {/* Category Tabs */}
              <div className="flex items-center gap-1.5 p-1 bg-black/[0.04] rounded-xl">
                {(['전체', '대관', '강의실', '시간표', '시스템'] as LogCategoryFilter[]).map(cat => {
                  const isActive = selectedCategory === cat;
                  const count = categoryCounts[cat] || 0;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-lg text-[12px] font-medium transition-all flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-white text-[#1D1D1F] font-semibold shadow-apple-sm'
                          : 'text-[#6E6E73] hover:text-[#1D1D1F]'
                      }`}
                    >
                      <span>{cat}</span>
                      <span
                        className={`text-[10.5px] px-1.5 py-0.2 rounded-full ${
                          isActive ? 'bg-[#0071E3]/10 text-[#0071E3] font-bold' : 'bg-black/[0.06] text-[#86868B]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Search & Export */}
              <div className="flex items-center gap-2.5 flex-1 sm:flex-initial justify-end">
                <div className="relative min-w-[220px] max-w-[320px] flex-1">
                  <Search className="w-3.5 h-3.5 text-[#86868B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="제목, 신청자, 사유, 처리자, IP 검색..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-black/[0.04] border border-black/10 focus:border-[#0071E3] focus:bg-white focus:outline-none text-[12.5px] text-[#1D1D1F] transition-all"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#86868B] hover:text-[#1D1D1F] text-[12px]"
                    >
                      ×
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleExportJson}
                  title="현재 조회된 로그 목록을 JSON 파일로 백업 다운로드합니다."
                  className="apple-pressable flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/[0.04] hover:bg-black/[0.08] text-[#1D1D1F] text-[12px] font-medium transition-colors shrink-0"
                >
                  <Download className="w-3.5 h-3.5 text-[#6E6E73]" />
                  <span className="hidden sm:inline">로그 저장</span>
                </button>
              </div>
            </div>

            {/* Table Column Headers */}
            <div className="px-6 py-2.5 bg-[#F5F5F7] border-b border-black/[0.06] flex items-center gap-3 text-[11.5px] font-semibold text-[#86868B] select-none shrink-0">
              <div className="w-36 shrink-0 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#86868B]/80" />
                <span>일시</span>
              </div>
              <div className="w-24 shrink-0">구분</div>
              <div className="flex-1 min-w-0">작업 내용 및 상세 내역</div>
              <div className="w-24 shrink-0 flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-[#86868B]/80" />
                <span>처리자</span>
              </div>
              <div className="w-28 shrink-0 flex items-center gap-1 font-mono">
                <Globe className="w-3.5 h-3.5 text-[#86868B]/80" />
                <span>접속 IP</span>
              </div>
            </div>

            {/* Content List Area (Single Line per Row) */}
            <div className="flex-1 overflow-y-auto divide-y divide-black/[0.04] bg-white apple-scrollbar">
              {isLoading && logs.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-[#86868B] gap-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#0071E3]" />
                  <span className="text-[13px]">감사 로그를 불러오는 중...</span>
                </div>
              ) : filteredLogs.length === 0 ? (
                <div className="h-64 flex flex-col items-center justify-center text-[#86868B] gap-2 p-8">
                  <FileText className="w-10 h-10 stroke-[1.2] text-[#86868B]/60" />
                  <div className="text-[14px] font-semibold text-[#1D1D1F]">표시할 작업 로그가 없습니다</div>
                  <p className="text-[12px] text-[#86868B]">
                    {searchQuery ? '입력한 검색어와 일치하는 기록이 없습니다.' : '아직 기록된 감사 이력이 없습니다.'}
                  </p>
                </div>
              ) : (
                filteredLogs.map(log => (
                  <ActivityLogItemCard
                    key={log.id}
                    log={log}
                  />
                ))
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-3 border-t border-black/[0.06] bg-white flex items-center justify-between text-[12px] text-[#86868B] shrink-0">
              <div className="flex items-center gap-2">
                <span>총 <strong className="text-[#1D1D1F] font-semibold">{filteredLogs.length}건</strong> 표시 중</span>
                {logs.length !== filteredLogs.length && (
                  <span>(전체 {logs.length}건 중)</span>
                )}
              </div>

              <button
                type="button"
                onClick={onClose}
                className="apple-pressable px-4.5 py-1.5 rounded-xl text-[12.5px] font-semibold bg-black/[0.06] hover:bg-black/[0.1] text-[#1D1D1F] transition-colors"
              >
                닫기
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
