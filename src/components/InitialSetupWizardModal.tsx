import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  Building2,
  Lock,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Globe,
  Copy,
  Check,
} from 'lucide-react';
import { SystemConfig, ServerInfo } from '../types/reservation';
import { apiSetupInitialPassword } from '../services/api';

interface InitialSetupWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  systemConfig: SystemConfig;
  onSaveConfig: (updates: Partial<SystemConfig>) => Promise<boolean>;
  serverInfo: ServerInfo | null;
  onCompleted: () => void;
  onPasswordChanged?: () => void;
}

export const InitialSetupWizardModal: React.FC<InitialSetupWizardModalProps> = ({
  isOpen,
  onClose,
  systemConfig,
  onSaveConfig,
  serverInfo,
  onCompleted,
  onPasswordChanged,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: System info
  const [department, setDepartment] = useState(systemConfig?.department || '');
  const [systemTitle, setSystemTitle] = useState(systemConfig?.systemTitle || '강의실 대관 관리 시스템');
  const [subtitle, setSubtitle] = useState(systemConfig?.subtitle || '실시간 대관 및 시간표 관리');
  const [adminContact, setAdminContact] = useState(systemConfig?.adminContact || '');

  // Step 2: Password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Step 3: Copy state
  const [copied, setCopied] = useState(false);
  const primaryUrl = serverInfo?.primaryUrl || 'http://localhost:3000';

  const handleStep1Next = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await onSaveConfig({
        department: department.trim(),
        systemTitle: systemTitle.trim() || '강의실 대관 관리 시스템',
        subtitle: subtitle.trim() || '실시간 대관 및 시간표 관리',
        adminContact: adminContact.trim(),
      });
    } catch (err) {
      console.warn('Config save warning in Step 1:', err);
    }
    setStep(2);
  };

  const handleStep2Next = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword.trim()) {
      setPasswordError('관리자 비밀번호를 입력해주세요.');
      return;
    }
    if (newPassword.length < 4) {
      setPasswordError('비밀번호는 최소 4자 이상이어야 합니다.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('비밀번호와 확인 입력이 일치하지 않습니다.');
      return;
    }

    setPasswordError(null);
    setIsSubmitting(true);
    try {
      const res = await apiSetupInitialPassword(newPassword.trim());
      setIsSubmitting(false);

      if (res.success) {
        if (onPasswordChanged) onPasswordChanged();
        try {
          await onSaveConfig({
            department: department.trim(),
            systemTitle: systemTitle.trim() || '강의실 대관 관리 시스템',
            subtitle: subtitle.trim() || '실시간 대관 및 시간표 관리',
            adminContact: adminContact.trim(),
          });
        } catch {}
        setStep(3);
      } else {
        setPasswordError(res.error || '비밀번호 설정에 실패했습니다.');
      }
    } catch (err: any) {
      setIsSubmitting(false);
      setPasswordError(err?.message || '비밀번호 설정 중 통신 오류가 발생했습니다.');
    }
  };

  const handleFinish = () => {
    if (onPasswordChanged) onPasswordChanged();
    onCompleted();
    onClose();
  };

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(primaryUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="setup-wizard-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-black/45"
            onClick={onClose}
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: 'spring', stiffness: 350, damping: 28 }}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col z-10 p-6"
          >
            {/* Top Step Progress Bar */}
            <div className="flex items-center justify-between pb-4 border-b border-black/[0.06] shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#0071E3] text-white flex items-center justify-center shadow-apple-sm">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-[16px] font-bold text-[#1D1D1F] tracking-tight">
                    시스템 초기 설정 마법사
                  </h2>
                  <p className="text-[11.5px] text-[#86868B]">
                    단계 {step} / 3
                  </p>
                </div>
              </div>

              {/* Progress dots */}
              <div className="flex items-center gap-1.5">
                {[1, 2, 3].map(s => (
                  <div
                    key={s}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      s === step
                        ? 'w-6 bg-[#0071E3]'
                        : s < step
                        ? 'w-2.5 bg-emerald-500'
                        : 'w-2 bg-black/10'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Step 1: System Title & Department */}
            {step === 1 && (
              <form onSubmit={handleStep1Next} className="py-4 space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#1D1D1F]">기관 및 시스템 기본 정보 설정</h3>
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    대관 화면 상단과 모바일 접속 페이지에 표시될 기본 명칭을 설정합니다.
                  </p>
                </div>

                <div className="space-y-3 text-[12.5px]">
                  <div>
                    <label className="block font-semibold text-[#6E6E73] mb-1">학과 / 연구실 / 기관명</label>
                    <input
                      type="text"
                      value={department}
                      onChange={e => setDepartment(e.target.value)}
                      placeholder="예: 학과/연구실/기관명 입력 (비워둘 수 있습니다)"
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] border border-black/[0.08] focus:bg-white text-[#1D1D1F] focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#6E6E73] mb-1">시스템 타이틀</label>
                    <input
                      type="text"
                      required
                      value={systemTitle}
                      onChange={e => setSystemTitle(e.target.value)}
                      placeholder="예: 강의실 대관 관리 시스템"
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] border border-black/[0.08] focus:bg-white text-[#1D1D1F] focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#6E6E73] mb-1">부제목 / 설명</label>
                    <input
                      type="text"
                      value={subtitle}
                      onChange={e => setSubtitle(e.target.value)}
                      placeholder="예: 실시간 대관 및 시간표 관리"
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] border border-black/[0.08] focus:bg-white text-[#1D1D1F] focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#6E6E73] mb-1">관리자 연락처 / 행정실 문의처 (선택)</label>
                    <input
                      type="text"
                      value={adminContact}
                      onChange={e => setAdminContact(e.target.value)}
                      placeholder="예: 학과사무실 02-1234-5678"
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] border border-black/[0.08] focus:bg-white text-[#1D1D1F] focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    className="apple-pressable flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-semibold shadow-sm"
                  >
                    <span>다음 단계</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: Administrator Password Setup (No previous password required) */}
            {step === 2 && (
              <form onSubmit={handleStep2Next} className="py-4 space-y-4">
                <div>
                  <h3 className="text-[15px] font-bold text-[#1D1D1F]">관리자 비밀번호 설정</h3>
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    관리자 콘솔에 접근할 때 사용할 안전한 비밀번호를 설정해주세요.
                  </p>
                </div>

                {passwordError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[12px] font-medium">
                    {passwordError}
                  </div>
                )}

                <div className="space-y-3 text-[12.5px]">
                  <div>
                    <label className="block font-semibold text-[#6E6E73] mb-1">관리자 비밀번호</label>
                    <input
                      type="password"
                      required
                      autoFocus
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="새 비밀번호 입력 (4자 이상)"
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] border border-black/[0.08] focus:bg-white text-[#1D1D1F] focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[#6E6E73] mb-1">비밀번호 확인</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="비밀번호 다시 입력"
                      className="w-full px-3 py-2 rounded-xl bg-[#F5F5F7] border border-black/[0.08] focus:bg-white text-[#1D1D1F] focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] outline-none"
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="apple-pressable flex items-center gap-1 px-3 py-2 rounded-xl text-[#6E6E73] hover:bg-black/5 text-[12.5px] font-medium"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>이전</span>
                  </button>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="apple-pressable flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12.5px] font-semibold shadow-sm disabled:opacity-50"
                  >
                    <span>{isSubmitting ? '설정 중...' : '비밀번호 설정 및 다음'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* Step 3: Complete & Web Access */}
            {step === 3 && (
              <div className="py-4 space-y-4">
                <div className="text-center py-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-2.5">
                    <CheckCircle2 className="w-6 h-6 stroke-[2.5]" />
                  </div>
                  <h3 className="text-[17px] font-bold text-[#1D1D1F]">모든 설정이 완료되었습니다!</h3>
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    이제 내부망(Wi-Fi/유선)을 통해 누구나 브라우저에서 대관 현황을 조회할 수 있습니다.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0071E3]/5 to-[#47A3FF]/10 border border-[#0071E3]/20 space-y-2">
                  <span className="text-[12px] font-bold text-[#0071E3] flex items-center gap-1.5">
                    <Globe className="w-4 h-4" /> 웹 접속 주소
                  </span>
                  <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-black/[0.08]">
                    <input
                      type="text"
                      readOnly
                      value={primaryUrl}
                      className="flex-1 text-[13.5px] font-mono font-semibold text-[#1D1D1F] bg-transparent outline-none px-2 select-all"
                    />
                    <button
                      onClick={handleCopyUrl}
                      className="apple-pressable flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0071E3] text-white text-[12px] font-semibold"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copied ? '복사됨' : '복사'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] text-[11.5px] text-[#6E6E73] space-y-1">
                  <div className="font-semibold text-[#1D1D1F] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>24시간 백그라운드 자동 가동</span>
                  </div>
                  <p className="leading-relaxed">
                    본 앱은 윈도우 시작 시 자동으로 실행되며, 창을 닫아도 시스템 트레이에서 계속 백그라운드로 작동합니다.
                  </p>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="apple-pressable w-full py-2.5 rounded-xl bg-[#0071E3] hover:bg-[#0077ED] text-white text-[13px] font-semibold shadow-apple-sm transition-all shadow-blue-500/20 text-center"
                  >
                    관리자 콘솔 시작하기
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
