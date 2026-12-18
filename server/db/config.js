import { db } from './connection.js';
import { mapRoomRow, mapReservationRow, mapClassRow, mapSemesterRow } from './mappers.js';
import { getDefaultSemesterInfo } from './semesters.js';
import { logActivity } from './logs.js';

export function getSystemConfig() {
  const rows = db.prepare('SELECT key, value FROM system_config').all();
  const config = {
    systemTitle: '강의실 대관 관리 시스템',
    subtitle: '종합 공간 매트릭스',
    department: '건축학과',
    adminContact: '',
    networkAccessMode: 'auto_lan', // 'auto_lan' | 'custom' | 'all'
    allowedIpPatterns: '',         // e.g. '165.229.61.*, 192.168.0.*'
  };
  for (const row of rows) {
    config[row.key] = row.value;
  }
  return config;
}

export function updateSystemConfig(updates) {
  if (!updates || typeof updates !== 'object') return getSystemConfig();
  const insertOrReplace = db.prepare(`
    INSERT INTO system_config (key, value, updated_at)
    VALUES (@key, @value, @updatedAt)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);
  const now = new Date().toISOString();
  const transaction = db.transaction(entries => {
    for (const [key, value] of Object.entries(entries)) {
      if (typeof value === 'string') {
        insertOrReplace.run({ key, value, updatedAt: now });
      }
    }
  });
  transaction(updates);
  return getSystemConfig();
}

export function getAllData(options = {}) {
  const sanitize = Boolean(options.sanitize);
  const rooms = db.prepare('SELECT * FROM rooms ORDER BY floor ASC, name ASC').all().map(mapRoomRow);
  let reservations = db.prepare('SELECT * FROM reservations ORDER BY date DESC, start_time ASC').all().map(mapReservationRow);
  const regularClasses = db.prepare('SELECT * FROM regular_classes ORDER BY day_of_week ASC, start_time ASC').all().map(mapClassRow);
  const semesters = db.prepare('SELECT * FROM semesters ORDER BY start_date DESC').all().map(mapSemesterRow);
  const acknowledgedConflicts = db.prepare('SELECT id, acknowledged_at, confirmer, reason FROM acknowledged_conflicts').all().map(r => ({
    id: r.id,
    acknowledgedAt: r.acknowledged_at,
    confirmer: r.confirmer || '관리자',
    reason: r.reason || '',
  }));

  if (sanitize) {
    reservations = reservations.map(r => ({
      ...r,
      applicant: '대관 완료(비공개)',
      contact: '',
      approver: '',
      memo: undefined,
      rawText: undefined,
    }));
  }

  return {
    rooms,
    reservations,
    regularClasses,
    semesters,
    acknowledgedConflicts,
    config: getSystemConfig(),
  };
}

export function toggleConflict(id, acknowledge, options = {}) {
  const confirmer = options.confirmer || '관리자';
  const reason = options.reason || '';
  const title = options.title || '';
  const ipAddress = options.ipAddress || '127.0.0.1';

  if (acknowledge) {
    const now = new Date().toISOString();
    db.prepare('INSERT OR REPLACE INTO acknowledged_conflicts (id, acknowledged_at, confirmer, reason) VALUES (?, ?, ?, ?)').run(id, now, confirmer, reason);
    logActivity({
      action: 'CONFLICT_ACKNOWLEDGE',
      category: '대관',
      targetId: id,
      targetTitle: title ? `중복 승인: ${title}` : `중복 대관 승인 (${id})`,
      details: { conflictId: id, confirmer, reason, acknowledgedAt: now },
      operator: confirmer,
      ipAddress,
    });
  } else {
    db.prepare('DELETE FROM acknowledged_conflicts WHERE id = ?').run(id);
    logActivity({
      action: 'CONFLICT_UNACKNOWLEDGE',
      category: '대관',
      targetId: id,
      targetTitle: title ? `중복 승인 취소: ${title}` : `중복 대관 승인 취소 (${id})`,
      details: { conflictId: id },
      operator: confirmer,
      ipAddress,
    });
  }
  return true;
}

export function importFullBackup(backup) {
  const importTx = db.transaction((data) => {
    if (Array.isArray(data.rooms)) {
      db.prepare('DELETE FROM rooms').run();
      const insRoom = db.prepare(`
        INSERT INTO rooms (id, name, code, building, floor, capacity, type, tags, is_visible, is_bookable, has_projector, has_tv, created_at, updated_at)
        VALUES (@id, @name, @code, @building, @floor, @capacity, @type, @tags, @isVisible, @isBookable, @hasProjector, @hasTv, @createdAt, @updatedAt)
      `);
      for (const r of data.rooms) {
        insRoom.run({
          id: r.id,
          name: r.name,
          code: r.code || r.id,
          building: r.building || '건축관',
          floor: r.floor || 1,
          capacity: r.capacity || 30,
          type: r.type || '일반강의실',
          tags: JSON.stringify(r.tags || []),
          isVisible: r.isVisible !== false ? 1 : 0,
          isBookable: r.isBookable !== false ? 1 : 0,
          hasProjector: r.hasProjector !== false ? 1 : 0,
          hasTv: r.hasTv ? 1 : 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    if (Array.isArray(data.reservations)) {
      db.prepare('DELETE FROM reservations').run();
      const insRes = db.prepare(`
        INSERT INTO reservations (id, room_id, date, start_time, end_time, applicant, contact, approver, purpose, memo, raw_text, status, category, created_at, updated_at)
        VALUES (@id, @roomId, @date, @startTime, @endTime, @applicant, @contact, @approver, @purpose, @memo, @rawText, 'approved', @category, @createdAt, @updatedAt)
      `);
      for (const res of data.reservations) {
        insRes.run({
          id: res.id,
          roomId: res.roomId,
          date: res.date,
          startTime: res.startTime,
          endTime: res.endTime,
          applicant: res.applicant,
          contact: res.contact || '',
          approver: res.approver || '관리자',
          purpose: res.purpose || '일반 대관',
          memo: res.memo || '',
          rawText: res.rawText || '',
          category: res.category || '대관',
          createdAt: res.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    if (Array.isArray(data.regularClasses)) {
      db.prepare('DELETE FROM regular_classes').run();
      const insCls = db.prepare(`
        INSERT INTO regular_classes (id, room_id, semester_id, day, day_of_week, start_time, end_time, course_name, course_code, professor, program_type, raw_text, created_at)
        VALUES (@id, @roomId, @semesterId, @day, @dayOfWeek, @startTime, @endTime, @courseName, @courseCode, @professor, @programType, @rawText, @createdAt)
      `);
      for (const c of data.regularClasses) {
        insCls.run({
          id: c.id,
          roomId: c.roomId,
          semesterId: c.semesterId || getDefaultSemesterInfo().id,
          day: c.day,
          dayOfWeek: c.dayOfWeek || 1,
          startTime: c.startTime,
          endTime: c.endTime,
          courseName: c.courseName,
          courseCode: c.courseCode || '',
          professor: c.professor,
          programType: c.programType || '학부',
          rawText: c.rawText || '',
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (Array.isArray(data.semesters)) {
      db.prepare('DELETE FROM semesters').run();
      const insSem = db.prepare(`
        INSERT INTO semesters (id, name, start_date, end_date, description, is_active, created_at)
        VALUES (@id, @name, @startDate, @endDate, @description, 1, @createdAt)
      `);
      for (const s of data.semesters) {
        insSem.run({
          id: s.id,
          name: s.name,
          startDate: s.startDate,
          endDate: s.endDate,
          description: s.description || '',
          createdAt: new Date().toISOString(),
        });
      }
    }

    if (Array.isArray(data.acknowledgedConflicts)) {
      db.prepare('DELETE FROM acknowledged_conflicts').run();
      const insConf = db.prepare('INSERT INTO acknowledged_conflicts (id, acknowledged_at, confirmer, reason) VALUES (?, ?, ?, ?)');
      for (const item of data.acknowledgedConflicts) {
        if (typeof item === 'string') {
          insConf.run(item, new Date().toISOString(), '관리자', '');
        } else if (item && item.id) {
          insConf.run(item.id, item.acknowledgedAt || new Date().toISOString(), item.confirmer || '관리자', item.reason || '');
        }
      }
    }
  });

  importTx(backup);
  return true;
}

export function resetAllData(options = { keepSemester: true }) {
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM reservations').run();
    db.prepare('DELETE FROM regular_classes').run();
    db.prepare('DELETE FROM acknowledged_conflicts').run();
    db.prepare('DELETE FROM rooms').run();
    if (options && options.keepSemester === false) {
      db.prepare('DELETE FROM semesters').run();
    } else {
      const defSem = getDefaultSemesterInfo();
      const sem = db.prepare('SELECT id FROM semesters WHERE id = ?').get(defSem.id);
      if (!sem) {
        db.prepare(`
          INSERT INTO semesters (id, name, start_date, end_date, description, is_active, created_at)
          VALUES (@id, @name, @startDate, @endDate, @description, 1, @createdAt)
        `).run({
          ...defSem,
          createdAt: new Date().toISOString(),
        });
      }
    }
  });
  tx();
  return true;
}
