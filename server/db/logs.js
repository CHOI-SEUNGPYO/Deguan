import crypto from 'crypto';
import { db } from './connection.js';

export function logActivity({
  action,
  category = '대관',
  targetId = null,
  targetTitle = '',
  details = null,
  operator = '관리자',
  ipAddress = '127.0.0.1',
}) {
  try {
    const id = `LOG_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const timestamp = new Date().toISOString();
    const detailsJson = details ? (typeof details === 'string' ? details : JSON.stringify(details)) : null;

    db.prepare(`
      INSERT INTO activity_logs (id, action, category, target_id, target_title, details, operator, ip_address, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      action,
      category,
      targetId,
      targetTitle || '',
      detailsJson,
      operator || '관리자',
      ipAddress || '127.0.0.1',
      timestamp
    );
  } catch (err) {
    console.error('[ActivityLog] Failed to record log:', err);
  }
}

export function getActivityLogs({ category, search, limit = 100, offset = 0 } = {}) {
  let query = 'SELECT * FROM activity_logs WHERE 1=1';
  const params = [];

  if (category && category !== '전체') {
    query += ' AND category = ?';
    params.push(category);
  }

  if (search && search.trim()) {
    query += ' AND (target_title LIKE ? OR operator LIKE ? OR details LIKE ? OR ip_address LIKE ?)';
    const s = `%${search.trim()}%`;
    params.push(s, s, s, s);
  }

  query += ' ORDER BY timestamp DESC LIMIT ? OFFSET ?';
  params.push(Number(limit) || 100, Number(offset) || 0);

  const rows = db.prepare(query).all(...params);
  return rows.map(r => {
    let parsedDetails = null;
    if (r.details) {
      try {
        parsedDetails = JSON.parse(r.details);
      } catch {
        parsedDetails = r.details;
      }
    }
    return {
      id: r.id,
      action: r.action,
      category: r.category,
      targetId: r.target_id,
      targetTitle: r.target_title,
      details: parsedDetails,
      operator: r.operator,
      ipAddress: r.ip_address || '127.0.0.1',
      timestamp: r.timestamp,
    };
  });
}
