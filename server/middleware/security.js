import cors from 'cors';
import os from 'os';
import { getSystemConfig } from '../db.js';

// Parse optional custom allowed origins for external/cloud server deployments
// e.g. ALLOWED_ORIGINS=https://room.univ.ac.kr,http://203.250.10.5:3000 or *
const customAllowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map(s => s.trim())
  .filter(Boolean);

/**
 * Returns all active non-internal IPv4 addresses of this host machine.
 */
export function getLocalIps() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

/**
 * Normalizes Express/Node IP strings (e.g. ::ffff:192.168.0.5 -> 192.168.0.5, ::1 -> 127.0.0.1).
 */
export function normalizeClientIp(rawIp) {
  if (!rawIp) return '127.0.0.1';
  const str = String(rawIp).trim();
  if (str === '::1') return '127.0.0.1';
  if (str.startsWith('::ffff:')) return str.slice(7);
  return str;
}

export function isLoopbackIp(ip) {
  return ip === '127.0.0.1' || ip === '::1' || ip === 'localhost';
}

export function isRfc1918PrivateIp(ip) {
  return /^(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})$/.test(ip);
}

/**
 * Matches an IPv4 address against an exact IP or wildcard pattern (e.g. 165.229.61.*).
 */
export function matchesIpPattern(ip, pattern) {
  const clean = pattern.trim();
  if (!clean) return false;
  if (clean === '*') return true;
  const escaped = clean.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`).test(ip);
}

/**
 * Derives /24 wildcard subnets for all active IPv4 interfaces on this host PC.
 */
export function getAutoDetectedSubnets() {
  const subnets = new Set();
  for (const ip of getLocalIps()) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      subnets.add(`${parts[0]}.${parts[1]}.${parts[2]}.*`);
    }
  }
  return Array.from(subnets);
}

/**
 * Evaluates whether a normalized client IP is allowed under the saved networkAccessMode policy.
 */
export function isClientIpAllowed(clientIp) {
  // Host PC (loopback) is ALWAYS allowed so admins can never lock themselves out
  if (isLoopbackIp(clientIp)) return true;

  const config = getSystemConfig();
  const mode = config.networkAccessMode || 'auto_lan';

  if (mode === 'all') return true;

  if (mode === 'custom') {
    const patterns = (config.allowedIpPatterns || '')
      .split(/[\n,]+/)
      .map(s => s.trim())
      .filter(Boolean);
    // If custom mode has no patterns configured yet, safely fall back to auto_lan
    if (patterns.length > 0) {
      return patterns.some(pat => matchesIpPattern(clientIp, pat));
    }
  }

  // Default ('auto_lan'): allow RFC1918 private LAN + /24 subnets of this host PC's active IPs
  if (isRfc1918PrivateIp(clientIp)) return true;
  const hostSubnets = getAutoDetectedSubnets();
  return hostSubnets.some(subnet => matchesIpPattern(clientIp, subnet));
}

/**
 * Removes sensitive network-policy fields from config responses for unauthenticated callers.
 */
export function sanitizePublicConfig(config, isAdmin) {
  if (isAdmin) return config;
  const { networkAccessMode, allowedIpPatterns, ...publicFields } = config;
  return publicFields;
}

/**
 * Dynamic CORS middleware supporting same-origin, localhost, RFC1918 LAN, host IPs, and ALLOWED_ORIGINS.
 */
export function dynamicCorsMiddleware(req, res, next) {
  const middleware = cors({
    origin: (origin, callback) => {
      if (!origin || origin === 'null' || origin === 'file://') return callback(null, true);
      if (customAllowedOrigins.includes('*') || customAllowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      try {
        const parsed = new URL(origin);
        if (req.headers.host && parsed.host === req.headers.host) {
          return callback(null, true);
        }
        if (getLocalIps().includes(parsed.hostname)) {
          return callback(null, true);
        }
      } catch {
        // Fall through to regex checks
      }

      const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      const isPrivateLan = /^https?:\/\/(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin);
      if (isLocalhost || isPrivateLan) {
        return callback(null, true);
      }
      callback(new Error('CORS 정책에 의해 차단된 도메인입니다.'));
    },
    credentials: true,
  });
  middleware(req, res, next);
}

/**
 * Sets standard HTTP security headers and disables browser caching on all responses.
 */
export function securityHeadersMiddleware(req, res, next) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('X-Frame-Options', 'DENY');
  res.set('Referrer-Policy', 'no-referrer');
  res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
}

/**
 * Enforces the configured client IP allowlist across both API and web UI requests.
 */
export function ipAccessControlMiddleware(req, res, next) {
  const clientIp = normalizeClientIp(req.ip || req.socket?.remoteAddress || req.connection?.remoteAddress);
  if (isClientIpAllowed(clientIp)) {
    return next();
  }
  console.warn(`[Security] Blocked unauthorized client IP: ${clientIp} -> ${req.method} ${req.originalUrl}`);
  if (req.path.startsWith('/api')) {
    return res.status(403).json({
      success: false,
      error: `허용되지 않은 네트워크 IP(${clientIp})에서의 접근이 차단되었습니다. 관리자에게 IP 허용 등록을 요청하세요.`,
      code: 'IP_BLOCKED',
    });
  }
  return res.status(403).send(
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>접근 제한</title></head><body style="font-family:sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#F5F5F7;color:#1D1D1F;"><div style="background:#fff;padding:32px;border-radius:20px;box-shadow:0 8px 30px rgba(0,0,0,0.08);max-width:440px;text-align:center;"><h2 style="margin:0 0 12px;color:#E11D48;">네트워크 접근이 제한되었습니다</h2><p style="font-size:14px;color:#555;line-height:1.6;margin:0;">현재 접속 IP(<strong>${clientIp}</strong>)는 관리자가 허용한 내부망 대역에 포함되어 있지 않습니다.<br/>학과 사무실 관리자에게 문의해 주세요.</p></div></body></html>`
  );
}

// -------------------------------------------------------------
// Login Brute-Force Rate Limiter
// -------------------------------------------------------------
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 60 * 1000; // 1 minute lockout

export function checkLoginRateLimit(ip) {
  const key = normalizeClientIp(ip);
  const record = loginAttempts.get(key);
  if (!record) return { allowed: true };
  const now = Date.now();
  if (record.lockUntil && record.lockUntil > now) {
    const remainingSec = Math.ceil((record.lockUntil - now) / 1000);
    return {
      allowed: false,
      error: `연속된 로그인 실패로 차단되었습니다. ${remainingSec}초 후에 다시 시도해주세요.`,
    };
  }
  if (now - record.firstAttempt > LOCKOUT_WINDOW_MS) {
    loginAttempts.delete(key);
    return { allowed: true };
  }
  return { allowed: true };
}

export function recordLoginAttempt(ip, success) {
  const key = normalizeClientIp(ip);
  const now = Date.now();
  if (success) {
    loginAttempts.delete(key);
    return;
  }
  const record = loginAttempts.get(key) || { count: 0, firstAttempt: now, lockUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockUntil = now + LOCKOUT_WINDOW_MS;
    record.count = 0;
  }
  loginAttempts.set(key, record);
}

// Clean up expired rate-limit records every 10 minutes to prevent memory leaks
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of loginAttempts.entries()) {
    if (now - record.firstAttempt > LOCKOUT_WINDOW_MS * 5 && (!record.lockUntil || record.lockUntil < now)) {
      loginAttempts.delete(ip);
    }
  }
}, 10 * 60 * 1000).unref();
