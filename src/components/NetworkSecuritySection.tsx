import React, { useState, useEffect, useMemo } from 'react';
import { Globe, CheckCircle2 } from 'lucide-react';
import { NetworkAccessMode, ServerInfo, SystemConfig } from '../types/reservation';

interface NetworkSecuritySectionProps {
  systemConfig: SystemConfig;
  serverInfo?: ServerInfo | null;
  isOpen: boolean;
  onUpdateSystemConfig: (updates: Partial<SystemConfig>) => Promise<boolean | void>;
}

const ACCESS_MODE_OPTIONS: {
  id: NetworkAccessMode;
  title: string;
  description: string;
}[] = [
  {
    id: 'auto_lan',
    title: '자동 내부망 (추천)',
    description: '현재 PC 대역 및 사설 LAN 자동 허용',
  },
  {
    id: 'custom',
    title: '허용 IP 직접 지정',
    description: '입력한 IP/대역 외 외부 접속 차단',
  },
  {
    id: 'all',
    title: '전체 허용 (서버용)',
    description: '외부 서버/도메인 배포 시 모든 IP 허용',
  },
];

export const NetworkSecuritySection: React.FC<NetworkSecuritySectionProps> = ({
  systemConfig,
  serverInfo,
  isOpen,
  onUpdateSystemConfig,
}) => {
  const [networkAccessMode, setNetworkAccessMode] = useState<NetworkAccessMode>(
    (systemConfig.networkAccessMode as NetworkAccessMode) || 'auto_lan'
  );
  const [allowedIpPatterns, setAllowedIpPatterns] = useState<string>(
    systemConfig.allowedIpPatterns || ''
  );
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setNetworkAccessMode((systemConfig.networkAccessMode as NetworkAccessMode) || 'auto_lan');
    setAllowedIpPatterns(systemConfig.allowedIpPatterns || '');
  }, [systemConfig.networkAccessMode, systemConfig.allowedIpPatterns, isOpen]);

  const detectedSubnets = useMemo(() => {
    if (serverInfo?.detectedSubnets && serverInfo.detectedSubnets.length > 0) {
      return serverInfo.detectedSubnets;
    }
    return (serverInfo?.localIps || []).map(ip => {
      const parts = ip.split('.');
      return parts.length === 4 ? `${parts[0]}.${parts[1]}.${parts[2]}.*` : ip;
    });
  }, [serverInfo]);

  const handleAppendDetectedSubnets = () => {
    const existing = allowedIpPatterns
      .split(/[\n,]+/)
      .map(s => s.trim())
      .filter(Boolean);
    const merged = Array.from(new Set([...existing, ...detectedSubnets]));
    setAllowedIpPatterns(merged.join(', '));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await onUpdateSystemConfig({
        networkAccessMode,
        allowedIpPatterns: allowedIpPatterns.trim(),
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="pt-6 border-t border-black/[0.08] space-y-4">
      <div>
        <h4 className="text-[14.5px] font-bold text-[#1D1D1F] flex items-center gap-1.5">
          <Globe className="w-4 h-4 text-[#0071E3]" />
          <span>네트워크 접속 보안 (허용 IP / 대역 설정)</span>
        </h4>
        <p className="text-[12px] text-[#86868B] mt-0.5 leading-relaxed">
          이 서버에 웹으로 접속할 수 있는 네트워크 IP 범위를 제한합니다. 호스트 PC 본인(
          <code className="font-mono">127.0.0.1</code>)은 항상 허용되므로 설정 실수로 잠기지 않습니다.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {ACCESS_MODE_OPTIONS.map(option => {
          const isSelected = networkAccessMode === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setNetworkAccessMode(option.id)}
              className={`apple-pressable p-3 rounded-2xl text-left border transition-all ${
                isSelected
                  ? 'bg-blue-50/80 border-[#0071E3] ring-2 ring-[#0071E3]/15'
                  : 'bg-[#F5F5F7] border-black/[0.06] hover:bg-white'
              }`}
            >
              <div className="text-[12.5px] font-bold text-[#1D1D1F]">{option.title}</div>
              <div className="text-[11px] text-[#6E6E73] mt-0.5 leading-snug">
                {option.description}
              </div>
            </button>
          );
        })}
      </div>

      {detectedSubnets.length > 0 && (
        <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-200/70 flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[11.5px] text-[#1D1D1F]">
            <span className="font-semibold text-[#0071E3]">현재 PC 자동 감지 대역:</span>{' '}
            <span className="font-mono font-bold">{detectedSubnets.join(', ')}</span>
          </div>
          {networkAccessMode === 'custom' && (
            <button
              type="button"
              onClick={handleAppendDetectedSubnets}
              className="apple-pressable px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 text-[#0071E3] border border-blue-200 text-[11px] font-semibold"
            >
              + 현재 대역 추가
            </button>
          )}
        </div>
      )}

      {networkAccessMode === 'custom' && (
        <div className="space-y-1.5">
          <label className="block text-[12px] font-bold text-[#1D1D1F]">
            허용 IP / 대역 목록 (쉼표 또는 줄바꿈으로 구분, * 와일드카드 지원)
          </label>
          <textarea
            rows={3}
            value={allowedIpPatterns}
            onChange={e => setAllowedIpPatterns(e.target.value)}
            placeholder="예: 165.229.61.*, 192.168.0.*, 10.0.0.15"
            className="w-full px-3.5 py-2 text-[12.5px] font-mono bg-[#F5F5F7] rounded-xl border border-black/[0.08] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0071E3]/20 focus:border-[#0071E3] text-[#1D1D1F]"
          />
        </div>
      )}

      <div className="flex items-center justify-between pt-1">
        {saveSuccess ? (
          <div className="flex items-center gap-1.5 text-[12px] font-semibold text-emerald-600">
            <CheckCircle2 className="w-4 h-4" />
            <span>네트워크 보안 정책이 즉시 적용되었습니다.</span>
          </div>
        ) : (
          <div />
        )}

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="apple-pressable px-5 py-2 rounded-xl bg-[#1D1D1F] hover:bg-black text-white text-[12.5px] font-semibold shadow-apple-sm transition-all"
        >
          {isSaving ? '저장 중...' : '네트워크 보안 저장'}
        </button>
      </div>
    </div>
  );
};
