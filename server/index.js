import express from 'express';
import cors from 'cors';
import path from 'path';
import os from 'os';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  getAllData,
  createReservation,
  updateReservation,
  deleteReservation,
  batchCreateReservations,
  createRoom,
  updateRoom,
  deleteRoom,
  createRegularClass,
  updateRegularClass,
  deleteRegularClass,
  deleteAllRegularClasses,
  batchImportTimetable,
  saveSemester,
  deleteSemester,
  resetAllData,
  toggleConflict,
  importFullBackup,
  verifyPassword,
  validateSessionToken,
  revokeSessionToken,
  changePassword,
  setAdminPasswordDirect,
  isDefaultPassword,
  isSetupCompleted,
  getSystemConfig,
  updateSystemConfig,
  getActivityLogs,
} from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Restrict CORS to localhost, private intranet LAN ranges, Electron/file, or same-origin
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || origin === 'null' || origin === 'file://') return callback(null, true);
    const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
    const isPrivateLan = /^https?:\/\/(10\.\d{1,3}\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|165\.229\.\d{1,3}\.\d{1,3})(:\d+)?$/.test(origin);
    if (isLocalhost || isPrivateLan) {
      return callback(null, true);
    }
    callback(new Error('CORS 정책에 의해 차단된 도메인입니다.'));
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

// Force no-cache on all responses to prevent browser caching
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// -------------------------------------------------------------
// REST API Routes
// -------------------------------------------------------------
function getLocalIps() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if ('IPv4' === iface.family && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', serverTime: new Date().toISOString() });
});

// Download official Word user manual (.docx)
app.get('/api/manual/download', (req, res) => {
  const filename = '강의실 대관 관리 시스템 사용자 매뉴얼.docx';
  const manualPath = path.join(__dirname, '..', filename);
  if (!fs.existsSync(manualPath)) {
    return res.status(404).json({ success: false, error: '매뉴얼 파일을 찾을 수 없습니다.' });
  }
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
  res.sendFile(manualPath);
});

app.get('/api/server-info', (req, res) => {
  try {
    const localIps = getLocalIps();
    const config = getSystemConfig();
    res.json({
      success: true,
      port: Number(PORT),
      localIps,
      hostname: os.hostname(),
      platform: process.platform,
      isSetupCompleted: isSetupCompleted(),
      requiresSetup: !isSetupCompleted(),
      isDefaultPassword: !isSetupCompleted(),
      systemConfig: config,
      primaryUrl: localIps.length > 0 ? `http://${localIps[0]}:${PORT}` : `http://localhost:${PORT}`,
      localhostUrl: `http://localhost:${PORT}`,
    });
  } catch (err) {
    console.error('Error in /api/server-info:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Authentication Routes & Security Middleware (Brute-force protection)
// -------------------------------------------------------------
const loginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 60 * 1000; // 1 minute lockout

function checkLoginRateLimit(ip) {
  const record = loginAttempts.get(ip);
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
    loginAttempts.delete(ip);
    return { allowed: true };
  }
  return { allowed: true };
}

function recordLoginAttempt(ip, success) {
  const now = Date.now();
  if (success) {
    loginAttempts.delete(ip);
    return;
  }
  const record = loginAttempts.get(ip) || { count: 0, firstAttempt: now, lockUntil: 0 };
  record.count += 1;
  if (record.count >= MAX_ATTEMPTS) {
    record.lockUntil = now + LOCKOUT_WINDOW_MS;
    record.count = 0;
  }
  loginAttempts.set(ip, record);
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

app.post('/api/auth/login', (req, res) => {
  try {
    if (!isSetupCompleted()) {
      return res.status(400).json({
        success: false,
        error: '시스템 초기 설정이 완료되지 않았습니다. 설정 마법사에서 비밀번호를 먼저 설정해주세요.',
        requiresSetup: true,
      });
    }

    const clientIp = req.ip || req.connection.remoteAddress || 'unknown';
    const rateCheck = checkLoginRateLimit(clientIp);
    if (!rateCheck.allowed) {
      return res.status(429).json({ success: false, error: rateCheck.error });
    }

    const { password } = req.body;
    const result = verifyPassword(password);
    if (!result) {
      recordLoginAttempt(clientIp, false);
      return res.status(401).json({ success: false, error: '비밀번호가 일치하지 않습니다.' });
    }
    recordLoginAttempt(clientIp, true);
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('Error in /api/auth/login:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get('/api/auth/status', (req, res) => {
  try {
    const token = req.headers['x-auth-token'];
    const isValid = validateSessionToken(token);
    const setupDone = isSetupCompleted();
    res.json({
      success: true,
      authenticated: isValid,
      isSetupCompleted: setupDone,
      requiresSetup: !setupDone,
      isDefaultPassword: !setupDone,
    });
  } catch (err) {
    console.error('Error in /api/auth/status:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  try {
    const token = req.headers['x-auth-token'];
    revokeSessionToken(token);
    res.json({ success: true });
  } catch (err) {
    console.error('Error in /api/auth/logout:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/change-password', (req, res) => {
  try {
    const clientIp = req.ip || req.connection?.remoteAddress || 'unknown';
    const token = req.headers['x-auth-token'];
    const isAuthenticated = validateSessionToken(token);

    // Only unauthenticated callers are subjected to the IP brute-force lockout
    if (!isAuthenticated) {
      const rateCheck = checkLoginRateLimit(clientIp);
      if (!rateCheck.allowed) {
        return res.status(429).json({ success: false, error: rateCheck.error });
      }
    }

    const { oldPassword, newPassword } = req.body;
    const result = changePassword(oldPassword, newPassword, '관리자', clientIp);
    if (!result.success) {
      if (!isAuthenticated) {
        recordLoginAttempt(clientIp, false);
      }
      return res.status(400).json(result);
    }

    // Success: reset login attempt lockout on this IP
    recordLoginAttempt(clientIp, true);
    res.json(result);
  } catch (err) {
    console.error('Error in /api/auth/change-password:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/setup-password', (req, res) => {
  try {
    const token = req.headers['x-auth-token'];
    const isAuthenticated = validateSessionToken(token);
    const setupDone = isSetupCompleted();

    // Allow setting password if system is not yet setup OR caller is an authenticated admin
    if (setupDone && !isAuthenticated) {
      return res.status(403).json({
        success: false,
        error: '초기 설정이 이미 완료되었습니다. 비밀번호 변경은 관리자 로그인 후 진행해주세요.',
      });
    }

    const clientIp = req.ip || req.connection?.remoteAddress || '127.0.0.1';
    const { newPassword } = req.body;
    const result = setAdminPasswordDirect(newPassword, '관리자', clientIp);
    if (!result.success) {
      return res.status(400).json(result);
    }

    // Clear any previous login lockout on this IP
    recordLoginAttempt(clientIp, true);
    res.json(result);
  } catch (err) {
    console.error('Error in /api/auth/setup-password:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Guard data APIs: allow public read of /all and GET /config, protect write and admin APIs
app.use('/api', (req, res, next) => {
  const normalizedPath = req.path.replace(/\/+$/, '') || '/';
  const openPaths = ['/health', '/auth/login', '/auth/status', '/auth/change-password', '/auth/setup-password', '/all', '/server-info'];
  if (openPaths.includes(normalizedPath)) {
    return next();
  }

  // Allow public read of system title & department config, and allow config updates during initial setup wizard
  if (normalizedPath === '/config' && (req.method === 'GET' || !isSetupCompleted())) {
    return next();
  }

  const token = req.headers['x-auth-token'];
  if (!validateSessionToken(token)) {
    return res.status(401).json({
      success: false,
      error: '관리자 권한이 필요합니다. 로그인 후 다시 시도해주세요.',
      code: 'UNAUTHORIZED',
    });
  }

  next();
});

// Fetch all initial data (Publicly viewable; unauthenticated clients receive sanitized personal info)
app.get('/api/all', (req, res) => {
  try {
    const token = req.headers['x-auth-token'];
    const isAdmin = validateSessionToken(token);
    const data = getAllData({ sanitize: !isAdmin });
    res.json({ success: true, data, isAdmin });
  } catch (err) {
    console.error('Error in /api/all:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// System Config endpoints
app.get('/api/config', (req, res) => {
  try {
    const config = getSystemConfig();
    res.json({ success: true, data: config });
  } catch (err) {
    console.error('Error in GET /api/config:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/config', (req, res) => {
  try {
    const updated = updateSystemConfig(req.body);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error in PUT /api/config:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Activity / Audit Logs Endpoint
app.get('/api/logs', (req, res) => {
  try {
    const { category, search, limit, offset } = req.query;
    const logs = getActivityLogs({ category, search, limit, offset });
    res.json({ success: true, data: logs });
  } catch (err) {
    console.error('Error in GET /api/logs:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Reservations CRUD
app.post('/api/reservations', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const created = createReservation(req.body, req.body.approver || '관리자', clientIp);
    res.json({ success: true, data: created });
  } catch (err) {
    console.error('Error creating reservation:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/reservations/:id', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const updated = updateReservation(req.params.id, req.body, req.body.approver || '관리자', clientIp);
    if (!updated) {
      return res.status(404).json({ success: false, error: '대관 내역을 찾을 수 없습니다.' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error updating reservation:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/reservations/:id', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const { canceledBy, reason } = req.body || {};
    const ok = deleteReservation(req.params.id, canceledBy || '관리자', reason || '', clientIp);
    res.json({ success: ok });
  } catch (err) {
    console.error('Error deleting reservation:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/reservations/batch', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const items = req.body.reservations || [];
    const created = batchCreateReservations(items, req.body.approver || '관리자', clientIp);
    res.json({ success: true, count: created.length });
  } catch (err) {
    console.error('Error batch creating reservations:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Rooms CRUD
app.post('/api/rooms', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const created = createRoom(req.body, '관리자', clientIp);
    res.json({ success: true, data: created });
  } catch (err) {
    console.error('Error creating room:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/rooms/:id', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const updated = updateRoom(req.params.id, req.body, '관리자', clientIp);
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error updating room:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/rooms/:id', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const ok = deleteRoom(req.params.id, '관리자', clientIp);
    res.json({ success: ok });
  } catch (err) {
    console.error('Error deleting room:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Conflicts
app.post('/api/conflicts/toggle', (req, res) => {
  try {
    const { id, acknowledge, confirmer, reason, title } = req.body;
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    toggleConflict(id, acknowledge, { confirmer, reason, title, ipAddress: clientIp });
    res.json({ success: true });
  } catch (err) {
    console.error('Error toggling conflict:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Full Backup Import
app.post('/api/backup/import', (req, res) => {
  try {
    importFullBackup(req.body);
    res.json({ success: true });
  } catch (err) {
    console.error('Error importing backup:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Regular Classes CRUD
app.post('/api/classes', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const created = createRegularClass(req.body, '관리자', clientIp);
    res.json({ success: true, data: created });
  } catch (err) {
    console.error('Error creating regular class:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.put('/api/classes/:id', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const updated = updateRegularClass(req.params.id, req.body, '관리자', clientIp);
    if (!updated) {
      return res.status(404).json({ success: false, error: '수업 정보를 찾을 수 없습니다.' });
    }
    res.json({ success: true, data: updated });
  } catch (err) {
    console.error('Error updating regular class:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/classes/:id', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const ok = deleteRegularClass(req.params.id, '관리자', clientIp);
    res.json({ success: ok });
  } catch (err) {
    console.error('Error deleting regular class:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/classes', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const count = deleteAllRegularClasses('관리자', clientIp);
    res.json({ success: true, count });
  } catch (err) {
    console.error('Error deleting all regular classes:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Timetable Batch Import (Merge & Append or Replace)
app.post('/api/timetable/batch', (req, res) => {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const { semester, classInputs, options } = req.body;
    if (!semester || !Array.isArray(classInputs)) {
      return res.status(400).json({ success: false, error: '잘못된 시간표 등록 요청입니다.' });
    }
    const result = batchImportTimetable(semester, classInputs, options || {}, '관리자', clientIp);
    res.json({ success: true, data: result });
  } catch (err) {
    console.error('Error batch importing timetable:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Semesters CRUD
app.post('/api/semesters', (req, res) => {
  try {
    const saved = saveSemester(req.body);
    res.json({ success: true, data: saved });
  } catch (err) {
    console.error('Error saving semester:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete('/api/semesters/:id', (req, res) => {
  try {
    const ok = deleteSemester(req.params.id);
    res.json({ success: ok });
  } catch (err) {
    console.error('Error deleting semester:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Reset All Data (Clean Slate)
app.post('/api/reset', (req, res) => {
  try {
    resetAllData();
    res.json({ success: true, message: '모든 데이터가 성공적으로 초기화되었습니다.' });
  } catch (err) {
    console.error('Error resetting database:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// -------------------------------------------------------------
// Static Frontend Serving & SPA fallback
// -------------------------------------------------------------
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.use((req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.use((req, res) => {
    res.send('서버가 정상 구동 중입니다. 프론트엔드 빌드(npm run build) 후 다시 접속해주세요.');
  });
}

// -------------------------------------------------------------
// Start Server
// -------------------------------------------------------------
const server = app.listen(PORT, '0.0.0.0', () => {
  const localIps = getLocalIps();
  console.log('\n======================================================');
  console.log('🏛️  건축학과 강의실 대관 관리 시스템 (내부 DB 웹 서버)');
  console.log('------------------------------------------------------');
  console.log(`📌 로컬 접속 주소 (이 컴퓨터): http://localhost:${PORT}`);
  if (localIps.length > 0) {
    localIps.forEach(ip => {
      console.log(`🌐 내부망 접속 주소 (학과/와이파이): http://${ip}:${PORT}`);
    });
  }
  console.log('📁 데이터베이스 파일: data/deguan.db (SQLite 로컬 저장)');
  console.log('======================================================\n');
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[CRITICAL ERROR] 포트 ${PORT}가 이미 다른 프로그램에 의해 사용 중입니다.`);
    console.error('기존 프로세스를 종료하거나 PORT 환경변수를 변경해주세요.\n');
  } else {
    console.error('[CRITICAL SERVER ERROR]', err);
  }
  process.exit(1);
});

// Graceful termination handlers (especially for Electron parent exit on Windows)
process.on('disconnect', () => {
  console.log('[Server] Parent process disconnected, shutting down gracefully...');
  process.exit(0);
});

// Parent Watchdog: Auto-terminate if parent Electron process is killed from Task Manager or crashes
if (process.env.PARENT_PID) {
  const parentPid = parseInt(process.env.PARENT_PID, 10);
  if (!isNaN(parentPid)) {
    const parentWatchdog = setInterval(() => {
      try {
        // process.kill(pid, 0) checks if process exists without sending a signal
        process.kill(parentPid, 0);
      } catch (e) {
        console.log(`[Server Watchdog] Parent process (${parentPid}) has exited. Terminating child server process...`);
        clearInterval(parentWatchdog);
        process.exit(0);
      }
    }, 1500);
    parentWatchdog.unref();
  }
}

process.on('SIGTERM', () => {
  console.log('[Server] Received SIGTERM, exiting...');
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('[Server] Received SIGINT, exiting...');
  process.exit(0);
});
