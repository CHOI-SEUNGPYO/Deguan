import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Globe,
  Copy,
  Check,
  ExternalLink,
  X,
  Wifi,
  ShieldCheck,
  Server,
  Laptop,
  Info,
} from 'lucide-react';
import { ServerInfo } from '../types/reservation';

interface ServerInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  serverInfo: ServerInfo | null;
}

export const ServerInfoModal: React.FC<ServerInfoModalProps> = ({
  isOpen,
  onClose,
  serverInfo,
}) => {
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const handleCopy = (url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedUrl(url);
    setTimeout(() => setCopiedUrl(null), 2000);
  };

  const primaryUrl = serverInfo?.primaryUrl || 'http://localhost:3000';
  const localhostUrl = serverInfo?.localhostUrl || 'http://localhost:3000';
  const localIps = serverInfo?.localIps || [];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="server-info-modal-portal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15, ease: 'easeOut' }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            onClick={onClose}
            className="fixed inset-0 bg-black/40"
          />

          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-apple-modal border border-black/[0.08] overflow-hidden flex flex-col z-10 p-6"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-black/[0.06] shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-50 text-[#0071E3]">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-[17px] font-bold text-[#1D1D1F] tracking-tight flex items-center gap-2">
                    <span>웹 브라우저 접속 및 서버 정보</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      정상 가동 중
                    </span>
                  </h2>
                  <p className="text-[12px] text-[#86868B] mt-0.5">
                    다른 컴퓨터나 스마트폰에서 실시간으로 접속할 수 있는 주소입니다.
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
              {/* Primary Network URL Box */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-[#0071E3]/5 to-[#47A3FF]/10 border border-[#0071E3]/20 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-[#0071E3] flex items-center gap-1.5">
                    <Wifi className="w-4 h-4" /> 학과 내부망 / Wi-Fi 접속 주소 (추천)
                  </span>
                  <span className="text-[11px] font-medium text-[#86868B]">스마트폰 · 태블릿 · 타 PC</span>
                </div>

                <div className="flex items-center gap-2 p-2 bg-white rounded-xl border border-black/[0.08] shadow-sm">
                  <input
                    type="text"
                    readOnly
                    value={primaryUrl}
                    className="flex-1 text-[14px] font-mono font-semibold text-[#1D1D1F] bg-transparent outline-none px-2 select-all"
                  />
                  <button
                    onClick={() => handleCopy(primaryUrl)}
                    className="apple-pressable flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0071E3] hover:bg-[#0077ED] text-white text-[12px] font-semibold shadow-sm whitespace-nowrap"
                  >
                    {copiedUrl === primaryUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>복사됨!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>주소 복사</span>
                      </>
                    )}
                  </button>
                  <a
                    href={primaryUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="apple-pressable p-1.5 rounded-lg border border-black/[0.08] text-[#6E6E73] hover:text-[#1D1D1F] hover:bg-black/[0.03]"
                    title="새 탭에서 열기"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Local PC Address */}
              <div className="p-3 rounded-2xl bg-[#F5F5F7] border border-black/[0.06] flex items-center justify-between gap-3 text-[12px]">
                <div className="flex items-center gap-2 min-w-0">
                  <Server className="w-4 h-4 text-[#86868B] shrink-0" />
                  <div className="min-w-0">
                    <span className="font-semibold text-[#1D1D1F]">이 컴퓨터 로컬 주소: </span>
                    <span className="font-mono text-[#6E6E73]">{localhostUrl}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleCopy(localhostUrl)}
                  className="apple-pressable text-[11.5px] font-medium px-2.5 py-1 rounded-lg bg-white border border-black/[0.08] text-[#1D1D1F] hover:bg-black/[0.02] shadow-sm shrink-0 flex items-center gap-1"
                >
                  {copiedUrl === localhostUrl ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedUrl === localhostUrl ? '복사됨' : '복사'}</span>
                </button>
              </div>

              {/* Multiple IPs if available */}
              {localIps.length > 1 && (
                <div className="p-3 rounded-2xl bg-white border border-black/[0.06] space-y-1.5">
                  <span className="text-[11.5px] font-semibold text-[#86868B] block">감지된 다른 네트워크 어댑터 IP:</span>
                  <div className="flex flex-wrap gap-1.5">
                    {localIps.slice(1).map(ip => (
                      <span
                        key={ip}
                        onClick={() => handleCopy(`http://${ip}:${serverInfo?.port || 3000}`)}
                        className="apple-pressable font-mono text-[11px] px-2 py-0.5 rounded bg-black/[0.04] text-[#1D1D1F] hover:bg-blue-50 hover:text-[#0071E3] cursor-pointer"
                        title="클릭하여 복사"
                      >
                        http://{ip}:{serverInfo?.port || 3000}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Friendly Guide Cards */}
              <div className="grid grid-cols-2 gap-2.5 pt-1 text-[11.5px]">
                <div className="p-3 rounded-2xl bg-white border border-black/[0.06] space-y-1">
                  <div className="font-semibold text-[#1D1D1F] flex items-center gap-1">
                    <Laptop className="w-3.5 h-3.5 text-[#0071E3]" />
                    <span>누구나 웹 접속 가능</span>
                  </div>
                  <p className="text-[#86868B] leading-relaxed">
                    동일한 Wi-Fi나 유선 네트워크에 연결된 기기라면 별도 프로그램 설치 없이 브라우저에서 바로 사용 가능합니다.
                  </p>
                </div>

                <div className="p-3 rounded-2xl bg-white border border-black/[0.06] space-y-1">
                  <div className="font-semibold text-[#1D1D1F] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>24시간 백그라운드</span>
                  </div>
                  <p className="text-[#86868B] leading-relaxed">
                    창을 닫아도 시스템 트레이에 상주하며 컴퓨터가 켜져 있는 동안 서비스가 중단 없이 지속됩니다.
                  </p>
                </div>
              </div>

              {/* Firewall / Network Note */}
              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 text-[11.5px] text-amber-900 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <strong>접속이 안 되시나요?</strong> 처음 실행 시 윈도우 방화벽 경고창에서 <strong>'액세스 허용'</strong>을 눌러주셔야 다른 PC에서 접속이 가능합니다.
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-black/[0.06] flex justify-end shrink-0">
              <button
                onClick={onClose}
                className="apple-pressable px-4 py-2 rounded-xl bg-[#1D1D1F] text-white text-[12.5px] font-semibold hover:bg-black"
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
