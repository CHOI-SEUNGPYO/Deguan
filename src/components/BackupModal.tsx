import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Download,
  Upload,
  Database,
  CheckCircle2,
  AlertTriangle,
  FileJson,
  ShieldCheck,
  FileSpreadsheet,
} from 'lucide-react';

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExportBackup: () => any;
  onImportBackup: (data: any) => boolean;
  roomsCount: number;
  classesCount: number;
  reservationsCount: number;
  onExportReservationsExcel?: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  isOpen,
  onClose,
  onExportBackup,
  onImportBackup,
  roomsCount,
  classesCount,
  reservationsCount,
  onExportReservationsExcel,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedBackupData, setSelectedBackupData] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Handle export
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

  // Handle file select
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setSelectedBackupData(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setErrorMsg('JSON 형식(.json)의 백업 파일만 선택해주세요.');
      return;
    }

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed.rooms || !parsed.regularClasses || !parsed.reservations) {
          setErrorMsg('유효한 강의실 대관 시스템 백업 파일 형식이 아닙니다.');
          return;
        }

        setSelectedBackupData(parsed);
      } catch (err) {
        setErrorMsg('JSON 파일을 분석하는 중 오류가 발생했습니다. 파일이 손상되었는지 확인해주세요.');
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!selectedBackupData) return;
    if (window.confirm('선택하신 백업 파일 데이터로 현재 시스템 전체를 복원하시겠습니까?')) {
      const success = onImportBackup(selectedBackupData);
      if (success) {
        onClose();
      }
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="backup-modal-portal"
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
            className="relative w-full max-w-xl bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col z-10 p-6"
          >
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-black/[0.06]">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-[18px] font-bold text-[#1D1D1F] tracking-tight">
                  데이터 백업 및 복원
                </h2>
                <p className="text-[12px] text-[#86868B] mt-0.5">
                  현재 데이터를 안전하게 파일로 보관하거나, 이전 백업 파일로 복원합니다.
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

          <div className="py-4 space-y-4">
            {/* Persistence Notice Callout */}
            <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200/80 text-[12px] text-[#1D1D1F] flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#0071E3] shrink-0 mt-0.5" />
              <div className="leading-relaxed">
                <strong>실시간 로컬 DB 자동 저장 안내 (엑셀 수동 저장 불필요):</strong>
                <p className="text-[#48484A] mt-0.5">
                  프로그램 내부 데이터베이스(SQLite: <code>data/deguan.db</code>)에 <strong>모든 대관 및 시간표 변경사항이 실시간으로 영구 저장</strong>되므로, 인터넷 사용 기록이나 캐시를 삭제해도 데이터가 100% 안전하게 유지됩니다.
                </p>
                <p className="text-[#6E6E73] mt-1 text-[11.5px]">
                  단, 다른 PC와 데이터를 공유하거나 컴퓨터 교체/포맷에 대비하여 필요할 때 아래에서 백업 파일을 다운로드해 두시면 안전합니다.
                </p>
              </div>
            </div>

            {/* Current Data Overview */}
            <div className="p-3 rounded-2xl bg-[#F5F5F7] border border-black/[0.05] flex items-center justify-around text-center text-[12px]">
              <div>
                <span className="text-[#86868B] block text-[11px]">등록 강의실</span>
                <strong className="text-[15px] text-[#1D1D1F] font-bold">{roomsCount}개</strong>
              </div>
              <div className="w-px h-6 bg-black/10" />
              <div>
                <span className="text-[#86868B] block text-[11px]">정규 수업 강좌</span>
                <strong className="text-[15px] text-[#1D1D1F] font-bold">{classesCount}개</strong>
              </div>
              <div className="w-px h-6 bg-black/10" />
              <div>
                <span className="text-[#86868B] block text-[11px]">등록 대관 내역</span>
                <strong className="text-[15px] text-[#0071E3] font-bold">{reservationsCount}건</strong>
              </div>
            </div>

            {/* Action 0: Export Reservations Only to Excel */}
            {onExportReservationsExcel && (
              <div className="p-4 rounded-2xl border border-emerald-200/80 bg-emerald-50/50 flex items-center justify-between gap-3 shadow-apple-sm">
                <div>
                  <h3 className="font-semibold text-[13.5px] text-emerald-950 flex items-center gap-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600" /> 대관 관리 대장 엑셀 내보내기 (.xlsx)
                  </h3>
                  <p className="text-[11.5px] text-emerald-800/80 mt-0.5">
                    현재 학기 및 전체 대관 일정(접수일시, 일정, 호실, 행사목적, 신청자 등)을 정돈된 공식 엑셀 파일로 출력합니다.
                  </p>
                </div>

                <button
                  onClick={onExportReservationsExcel}
                  className="apple-pressable px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[12px] font-semibold flex items-center gap-1.5 shrink-0 shadow-apple-sm"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>엑셀 다운로드</span>
                </button>
              </div>
            )}

            {/* Action 1: Export Backup */}
            <div className="p-4 rounded-2xl border border-black/[0.08] bg-white flex items-center justify-between gap-3 shadow-apple-sm">
              <div>
                <h3 className="font-semibold text-[13.5px] text-[#1D1D1F] flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-[#0071E3]" /> 전체 데이터 백업 파일 생성
                </h3>
                <p className="text-[11.5px] text-[#86868B] mt-0.5">
                  강의실, 수업 시간표, 대관 내역, 확인 상태를 하나의 .json 파일로 다운로드합니다.
                </p>
              </div>

              <button
                onClick={handleDownloadBackup}
                className="apple-pressable px-3.5 py-2 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-semibold flex items-center gap-1.5 shrink-0 shadow-apple-sm"
              >
                <Download className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>백업 다운로드</span>
              </button>
            </div>

            {/* Action 2: Import Backup */}
            <div className="p-4 rounded-2xl border border-black/[0.08] bg-white space-y-3 shadow-apple-sm">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[13.5px] text-[#1D1D1F] flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-emerald-600" /> 백업 파일로 데이터 복원
                  </h3>
                  <p className="text-[11.5px] text-[#86868B] mt-0.5">
                    이전에 다운로드한 백업 파일(.json)을 불러와 시스템을 복원합니다.
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="apple-pressable px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[12px] font-semibold flex items-center gap-1.5 shrink-0"
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>백업 파일 선택</span>
                </button>
              </div>

              {/* Error Message */}
              {errorMsg && (
                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11.5px] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Selected Backup File Preview */}
              {selectedBackupData && (
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/80 space-y-2 text-[12px]">
                  <div className="flex items-center justify-between text-emerald-800 font-semibold">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 백업 파일 분석 완료
                    </span>
                    <span className="text-[11px] text-[#6E6E73]">
                      백업 일시: {selectedBackupData.exportedAt || selectedBackupData.timestamp || '확인됨'}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center bg-white p-2 rounded-lg border border-black/[0.05]">
                    <div>
                      <span className="text-[10.5px] text-[#86868B] block">포함 강의실</span>
                      <strong className="text-[#1D1D1F]">{selectedBackupData.rooms?.length || 0}개</strong>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-[#86868B] block">포함 수업</span>
                      <strong className="text-[#1D1D1F]">{selectedBackupData.regularClasses?.length || 0}개</strong>
                    </div>
                    <div>
                      <span className="text-[10.5px] text-[#86868B] block">포함 대관</span>
                      <strong className="text-[#0071E3] font-bold">{selectedBackupData.reservations?.length || 0}건</strong>
                    </div>
                  </div>

                  <button
                    onClick={handleConfirmRestore}
                    className="apple-pressable w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-[12px] shadow-sm transition-all"
                  >
                    이 백업 파일 내용으로 복원 실행하기
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-black/[0.06] flex items-center justify-end">
            <button
              onClick={onClose}
              className="apple-pressable px-4 py-1.5 rounded-xl bg-black/[0.05] hover:bg-black/[0.08] text-[#1D1D1F] font-medium text-[12px] transition-colors"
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
