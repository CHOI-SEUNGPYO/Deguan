import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Lock, ArrowLeft, ShieldAlert, KeyRound, Building2 } from 'lucide-react';
import { SystemConfig } from '../types/reservation';
import { apiLogin } from '../services/api';

interface AdminLoginPageProps {
  systemConfig: SystemConfig;
  onLoginSuccess: (isDefaultPassword?: boolean) => void;
  onNavigateToPublic: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({
  systemConfig,
  onLoginSuccess,
  onNavigateToPublic,
}) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('관리자 비밀번호를 입력해주세요.');
      return;
    }

    setIsLoading(true);
    setError(null);

    const res = await apiLogin(password.trim());
    setIsLoading(false);

    if (res.success) {
      onLoginSuccess(res.isDefaultPassword);
    } else {
      setError(res.error || '비밀번호가 일치하지 않습니다.');
      setPassword('');
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center h-full w-full bg-[#F5F5F7] px-4 select-none">
      {/* Top back navigation */}
      <div className="absolute top-6 left-6">
        <button
          onClick={onNavigateToPublic}
          className="apple-pressable flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white/80 hover:bg-white text-[#1D1D1F] text-[13px] font-medium border border-black/[0.08] shadow-apple-sm transition-all"
        >
          <ArrowLeft className="w-4 h-4 text-[#86868B]" />
          <span>일반 강의실 조회 화면으로 돌아가기</span>
        </button>
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="w-full max-w-[420px] bg-white rounded-3xl shadow-apple-dialog border border-black/[0.08] p-8"
      >
        {/* Header Icon & Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#0071E3] to-[#47A3FF] flex items-center justify-center text-white shadow-apple-md shadow-blue-500/25 mb-4">
            <Lock className="w-7 h-7 stroke-[2.2]" />
          </div>
          <h2 className="text-[20px] font-bold text-[#1D1D1F] tracking-tight">
            관리자 콘솔 로그인
          </h2>
          <p className="text-[13px] text-[#86868B] mt-1.5 flex items-center gap-1.5 justify-center">
            <Building2 className="w-3.5 h-3.5 text-[#0071E3]" />
            <span>{systemConfig?.department || '건축학과'} {systemConfig?.systemTitle || '강의실 대관 관리 시스템'}</span>
          </p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3 rounded-2xl bg-rose-50 border border-rose-200/80 flex items-center gap-2.5 text-rose-700 text-[12.5px] font-medium">
            <ShieldAlert className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1.5 pl-1">
              관리자 비밀번호
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[#86868B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                autoFocus
                placeholder="비밀번호를 입력하세요"
                className="w-full pl-10 pr-4 py-2.5 text-[14px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] transition-all text-[#1D1D1F]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="apple-pressable w-full py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13.5px] font-semibold shadow-apple-sm transition-all shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <span>로그인하여 관리 시작</span>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-black/[0.06] text-center">
          <p className="text-[11.5px] text-[#A1A1A6] leading-relaxed">
            관리자 권한으로 로그인하면 대관 직접 등록, 엑셀 일괄 업로드 및 내보내기, 시간표 및 호실 관리가 가능합니다.
          </p>
        </div>
      </motion.div>
    </div>
  );
};
