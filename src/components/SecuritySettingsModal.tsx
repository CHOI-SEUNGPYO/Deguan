import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ShieldCheck, KeyRound, Lock, AlertTriangle, CheckCircle2, LogOut } from 'lucide-react';
import { apiChangePassword, apiLogout, apiCheckAuth } from '../services/api';

interface SecuritySettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  isDefaultPassword?: boolean;
  onPasswordChanged?: () => void;
  onLockScreen: () => void;
}

export const SecuritySettingsModal: React.FC<SecuritySettingsModalProps> = ({
  isOpen,
  onClose,
  isDefaultPassword,
  onPasswordChanged,
  onLockScreen,
}) => {
  const [currentIsDefaultPassword, setCurrentIsDefaultPassword] = useState<boolean>(!!isDefaultPassword);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    setCurrentIsDefaultPassword(!!isDefaultPassword);
  }, [isDefaultPassword]);

  useEffect(() => {
    if (isOpen) {
      apiCheckAuth().then(res => {
        if (res.isDefaultPassword !== undefined) {
          setCurrentIsDefaultPassword(res.isDefaultPassword);
        }
      }).catch(() => {});
    }
  }, [isOpen]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!currentPassword) {
      setError('현재 비밀번호를 입력해주세요.');
      return;
    }
    if (!newPassword || newPassword.length < 4) {
      setError('새 비밀번호는 최소 4자리 이상이어야 합니다.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('새 비밀번호 확인이 일치하지 않습니다.');
      return;
    }

    setIsLoading(true);
    const res = await apiChangePassword(currentPassword, newPassword);
    setIsLoading(false);

    if (res.success) {
      setSuccessMessage('비밀번호가 성공적으로 변경되었습니다.');
      setCurrentIsDefaultPassword(res.isDefaultPassword ?? false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      if (onPasswordChanged) onPasswordChanged();
      setTimeout(() => {
        setSuccessMessage(null);
        onClose();
      }, 1500);
    } else {
      setError(res.error || '비밀번호 변경에 실패했습니다.');
    }
  };

  const handleLockNow = async () => {
    await apiLogout();
    onClose();
    onLockScreen();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="security-settings-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-black/45"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative w-full max-w-[440px] bg-white rounded-3xl shadow-apple-dialog border border-black/[0.08] overflow-hidden z-10"
          >
          {/* Header */}
          <div className="px-6 py-5 border-b border-black/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 flex items-center justify-center text-[#0071E3]">
                <ShieldCheck className="w-5 h-5 stroke-[2.2]" />
              </div>
              <h2 className="text-[17px] font-semibold text-[#1D1D1F]">
                보안 및 시스템 비밀번호 설정
              </h2>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-[#86868B] hover:text-[#1D1D1F] hover:bg-black/[0.05] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Change Password Form */}
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
                  현재 비밀번호
                </label>
                <div className="relative flex items-center">
                  <KeyRound className="absolute left-3 w-4 h-4 text-[#86868B] pointer-events-none" />
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    placeholder="현재 비밀번호 입력"
                    className="w-full pl-9 pr-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
                  새 비밀번호 (최소 4자리)
                </label>
                <div className="relative flex items-center">
                  <Lock className="absolute left-3 w-4 h-4 text-[#86868B] pointer-events-none" />
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="새 비밀번호 입력"
                    className="w-full pl-9 pr-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#6E6E73] mb-1">
                  새 비밀번호 확인
                </label>
                <div className="relative flex items-center">
                  <Lock className="absolute left-3 w-4 h-4 text-[#86868B] pointer-events-none" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="새 비밀번호 다시 입력"
                    className="w-full pl-9 pr-3.5 py-2 text-[13px] bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] font-mono"
                  />
                </div>
              </div>

              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-600 text-[12px] font-medium">
                  {error}
                </div>
              )}

              {successMessage && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-[12px] font-medium flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{successMessage}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-medium shadow-apple-sm transition-all disabled:opacity-50"
              >
                {isLoading ? '변경 중...' : '비밀번호 변경 저장'}
              </button>
            </form>

            {/* Lock Screen / Logout Action */}
            <div className="pt-4 border-t border-black/[0.06] flex items-center justify-between">
              <div>
                <h4 className="text-[13px] font-semibold text-[#1D1D1F]">화면 잠금</h4>
                <p className="text-[11px] text-[#86868B]">자리를 비울 때 시스템을 즉시 잠급니다.</p>
              </div>
              <button
                type="button"
                onClick={handleLockNow}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-medium text-red-600 bg-red-50 hover:bg-red-100/80 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>화면 잠그기</span>
              </button>
            </div>
          </div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
  );
};
