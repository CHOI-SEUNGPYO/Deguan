import crypto from 'crypto';
import { db } from './connection.js';
import { logActivity } from './logs.js';

const LEGACY_PBKDF2_ITERATIONS = 1000;
const OWASP_PBKDF2_ITERATIONS = 210000;

function hashPassword(password, salt, iterations = OWASP_PBKDF2_ITERATIONS) {
  return crypto.pbkdf2Sync(password, salt, iterations, 64, 'sha512').toString('hex');
}

function safeEqualHex(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) return false;
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyStoredPasswordHash(password, salt, storedHash, storedIterRow) {
  const iterations = storedIterRow ? parseInt(storedIterRow.value, 10) : LEGACY_PBKDF2_ITERATIONS;
  const candidate = hashPassword(password, salt, Number.isFinite(iterations) ? iterations : LEGACY_PBKDF2_ITERATIONS);
  return {
    matched: safeEqualHex(candidate, storedHash),
    needsUpgrade: !storedIterRow || iterations < OWASP_PBKDF2_ITERATIONS,
  };
}

export function isSetupCompleted() {
  const row = db.prepare('SELECT value FROM system_auth WHERE key = ?').get('is_setup_completed');
  if (row) return row.value === 'true';
  const defRow = db.prepare('SELECT value FROM system_auth WHERE key = ?').get('is_default_password');
  if (defRow && defRow.value === 'true') return false;
  const hashRow = db.prepare('SELECT value FROM system_auth WHERE key = ?').get('password_hash');
  return !!hashRow;
}

export function isDefaultPassword() {
  return !isSetupCompleted();
}

export function initAuth() {
  const getSetting = db.prepare('SELECT value FROM system_auth WHERE key = ?');
  const existingHash = getSetting.get('password_hash');
  const existingSetup = getSetting.get('is_setup_completed');
  const defRow = getSetting.get('is_default_password');

  // If this is an existing database marked with default password or fresh install without hash
  if (!existingHash || (defRow && defRow.value === 'true')) {
    const ins = db.prepare('INSERT OR REPLACE INTO system_auth (key, value, updated_at) VALUES (?, ?, ?)');
    ins.run('is_setup_completed', 'false', new Date().toISOString());
    console.log('[Auth] System requires Initial Setup Wizard');
  } else if (!existingSetup && existingHash) {
    const ins = db.prepare('INSERT OR REPLACE INTO system_auth (key, value, updated_at) VALUES (?, ?, ?)');
    ins.run('is_setup_completed', 'true', new Date().toISOString());
  }

  // Clean up any expired session tokens on startup
  try {
    const expiredCount = db.prepare('DELETE FROM auth_sessions WHERE expires_at < ?').run(new Date().toISOString()).changes;
    if (expiredCount > 0) {
      console.log(`[Auth] Cleaned up ${expiredCount} expired session token(s)`);
    }
  } catch (err) {
    console.error('[Auth] Error cleaning expired sessions:', err);
  }
}

// Auto-run auth initialization
initAuth();

export function verifyPassword(password) {
  if (!password || typeof password !== 'string') return null;
  if (!isSetupCompleted()) return null;

  const getSetting = db.prepare('SELECT value FROM system_auth WHERE key = ?');
  const saltRow = getSetting.get('password_salt');
  const hashRow = getSetting.get('password_hash');
  const iterRow = getSetting.get('password_iterations');
  if (!saltRow || !hashRow) return null;

  const { matched, needsUpgrade } = verifyStoredPasswordHash(password, saltRow.value, hashRow.value, iterRow);
  if (!matched) {
    return null;
  }

  // Transparently upgrade legacy 1,000-iteration hashes to OWASP 210,000-iteration hashes on login
  if (needsUpgrade) {
    const upgradedSalt = crypto.randomBytes(16).toString('hex');
    const upgradedHash = hashPassword(password, upgradedSalt, OWASP_PBKDF2_ITERATIONS);
    const nowIso = new Date().toISOString();
    const upd = db.prepare('INSERT OR REPLACE INTO system_auth (key, value, updated_at) VALUES (?, ?, ?)');
    upd.run('password_salt', upgradedSalt, nowIso);
    upd.run('password_hash', upgradedHash, nowIso);
    upd.run('password_iterations', String(OWASP_PBKDF2_ITERATIONS), nowIso);
  }

  // Generate session token (valid for 30 days)
  const token = crypto.randomBytes(32).toString('hex');
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare('INSERT INTO auth_sessions (token, created_at, expires_at) VALUES (?, ?, ?)').run(token, createdAt, expiresAt);

  return {
    token,
    expiresAt,
    isSetupCompleted: true,
    isDefaultPassword: false,
  };
}

export function validateSessionToken(token) {
  if (!token || typeof token !== 'string') return false;
  const session = db.prepare('SELECT token, expires_at FROM auth_sessions WHERE token = ?').get(token);
  if (!session) return false;

  if (new Date(session.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
    return false;
  }
  return true;
}

export function revokeSessionToken(token) {
  if (!token) return true;
  db.prepare('DELETE FROM auth_sessions WHERE token = ?').run(token);
  return true;
}

export function changePassword(oldPassword, newPassword, operator = '관리자', ipAddress = '127.0.0.1') {
  if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 4) {
    return { success: false, error: '새 비밀번호는 최소 4자리 이상이어야 합니다.' };
  }

  const getSetting = db.prepare('SELECT value FROM system_auth WHERE key = ?');
  const saltRow = getSetting.get('password_salt');
  const hashRow = getSetting.get('password_hash');
  const iterRow = getSetting.get('password_iterations');
  if (!saltRow || !hashRow) {
    return { success: false, error: '인증 설정 오류가 발생했습니다.' };
  }

  const { matched } = verifyStoredPasswordHash(oldPassword, saltRow.value, hashRow.value, iterRow);
  if (!matched) {
    return { success: false, error: '현재 비밀번호가 일치하지 않습니다.' };
  }

  const newSalt = crypto.randomBytes(16).toString('hex');
  const newHash = hashPassword(newPassword.trim(), newSalt, OWASP_PBKDF2_ITERATIONS);
  const now = new Date().toISOString();

  const updateStmt = db.prepare('INSERT OR REPLACE INTO system_auth (key, value, updated_at) VALUES (?, ?, ?)');
  updateStmt.run('password_salt', newSalt, now);
  updateStmt.run('password_hash', newHash, now);
  updateStmt.run('password_iterations', String(OWASP_PBKDF2_ITERATIONS), now);
  updateStmt.run('is_setup_completed', 'true', now);
  db.prepare('DELETE FROM system_auth WHERE key = ?').run('is_default_password');

  // Invalidate all old sessions
  db.prepare('DELETE FROM auth_sessions').run();

  // Create a new session for the current user
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO auth_sessions (token, created_at, expires_at) VALUES (?, ?, ?)').run(token, now, expiresAt);

  logActivity({
    action: 'PASSWORD_CHANGE',
    category: '시스템',
    targetTitle: '관리자 비밀번호 변경',
    details: { isSetupCompleted: true },
    operator,
    ipAddress,
  });

  return { success: true, token, isSetupCompleted: true, isDefaultPassword: false };
}

export function setAdminPasswordDirect(newPassword, operator = '관리자', ipAddress = '127.0.0.1') {
  if (!newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 4) {
    return { success: false, error: '새 비밀번호는 최소 4자리 이상이어야 합니다.' };
  }

  const newSalt = crypto.randomBytes(16).toString('hex');
  const newHash = hashPassword(newPassword.trim(), newSalt, OWASP_PBKDF2_ITERATIONS);
  const now = new Date().toISOString();

  const updateStmt = db.prepare('INSERT OR REPLACE INTO system_auth (key, value, updated_at) VALUES (?, ?, ?)');
  updateStmt.run('password_salt', newSalt, now);
  updateStmt.run('password_hash', newHash, now);
  updateStmt.run('password_iterations', String(OWASP_PBKDF2_ITERATIONS), now);
  updateStmt.run('is_setup_completed', 'true', now);
  db.prepare('DELETE FROM system_auth WHERE key = ?').run('is_default_password');

  // Invalidate all old sessions
  db.prepare('DELETE FROM auth_sessions').run();

  // Create a new session for the current user
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO auth_sessions (token, created_at, expires_at) VALUES (?, ?, ?)').run(token, now, expiresAt);

  logActivity({
    action: 'SETUP_PASSWORD',
    category: '시스템',
    targetTitle: '관리자 비밀번호 설정 완료',
    details: { isSetupCompleted: true },
    operator,
    ipAddress,
  });

  return { success: true, token, isSetupCompleted: true, isDefaultPassword: false };
}
