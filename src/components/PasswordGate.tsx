import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, KeyRound, ArrowRight, Eye, EyeOff, AlertCircle, X } from 'lucide-react';
import { apiLogin } from '../services/api';

interface PasswordGateProps {
  isOpen?: boolean;
  onClose?: () => void;
  onAuthenticated: (isDefaultPassword?: boolean) => void;
}

export const PasswordGate: React.FC<PasswordGateProps> = ({
  isOpen = true,
  onClose,
  onAuthenticated,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('비밀번호를 입력해주세요.');
      return;
    }

    setIsLoading(true);
    setError(null);

    const res = await apiLogin(password.trim());
    setIsLoading(false);

    if (res.success) {
      setPassword('');
      onAuthenticated(res.isDefaultPassword);
      if (onClose) onClose();
    } else {
      setError(res.error || '비밀번호가 일치하지 않습니다.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 select-none">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 12 }}
        transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
        className="relative w-full max-w-[390px] bg-white rounded-3xl p-7 shadow-apple-dialog border border-black/[0.08]"
      >
        {/* Close button if modal has onClose */}
        {onClose && (
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/[0.05] transition-colors"
            title="닫기 (일반 조회 모드 유지)"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* System Icon & Heading */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-[#0071E3] to-[#47A3FF] flex items-center justify-center text-white shadow-apple-md shadow-blue-500/25 mb-3.5">
            <ShieldCheck className="w-7 h-7 stroke-[2.2]" />
          </div>
          <h2 className="text-[19px] font-semibold text-[#1D1D1F] tracking-tight">
            관리자 로그인
          </h2>
          <p className="text-[12.5px] text-[#6E6E73] mt-1 leading-relaxed">
            강의실·시간표 수정 및 시스템 관리를 위해<br />관리자 비밀번호를 입력해주세요.
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[12px] font-semibold text-[#6E6E73] ml-1">
              관리자 비밀번호
            </label>
            <div className="relative flex items-center">
              <KeyRound className="absolute left-3.5 w-4 h-4 text-[#86868B] pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                autoFocus
                value={password}
                onChange={e => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="비밀번호 입력"
                className="w-full pl-10 pr-10 py-2.5 text-[14px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] transition-all font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 text-[#86868B] hover:text-[#1D1D1F] transition-colors p-1"
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -4 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -4 }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 border border-red-200/70 text-red-600 text-[12px] font-medium"
              >
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] active:scale-[0.99] text-white text-[13.5px] font-medium shadow-apple-sm transition-all flex items-center justify-center gap-2 disabled:opacity-50 mt-2"
          >
            {isLoading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <span>관리자 모드로 전환</span>
                <ArrowRight className="w-4 h-4 stroke-[2.2]" />
              </>
            )}
          </button>
        </form>

        {/* Discreet security note without any default password hint */}
        <div className="mt-5 pt-3.5 border-t border-black/[0.06] text-center">
          <p className="text-[11px] text-[#86868B] leading-relaxed">
            비밀번호는 로그인 후 <strong>[설정 &gt; 보안 설정]</strong>에서 언제든 변경하실 수 있습니다.
          </p>
        </div>
      </motion.div>
    </div>
  );
};
