import { db } from './connection.js';

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      code TEXT,
      building TEXT NOT NULL DEFAULT '건축관',
      floor INTEGER NOT NULL DEFAULT 1,
      capacity INTEGER NOT NULL DEFAULT 30,
      type TEXT NOT NULL DEFAULT '일반강의실',
      tags TEXT DEFAULT '[]',
      is_visible INTEGER DEFAULT 1,
      is_bookable INTEGER DEFAULT 1,
      has_projector INTEGER DEFAULT 1,
      has_tv INTEGER DEFAULT 0,
      created_at TEXT,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      applicant TEXT NOT NULL,
      contact TEXT,
      approver TEXT NOT NULL DEFAULT '관리자',
      purpose TEXT NOT NULL,
      category TEXT DEFAULT '대관',
      memo TEXT,
      raw_text TEXT,
      status TEXT DEFAULT 'approved',
      created_at TEXT,
      updated_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_res_date ON reservations(date);
    CREATE INDEX IF NOT EXISTS idx_res_room ON reservations(room_id);
    CREATE INDEX IF NOT EXISTS idx_res_room_date ON reservations(room_id, date);

    CREATE TABLE IF NOT EXISTS regular_classes (
      id TEXT PRIMARY KEY,
      room_id TEXT NOT NULL,
      semester_id TEXT,
      day TEXT NOT NULL,
      day_of_week INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      course_name TEXT NOT NULL,
      course_code TEXT,
      professor TEXT NOT NULL,
      program_type TEXT DEFAULT '학부',
      raw_text TEXT,
      created_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_cls_room ON regular_classes(room_id, day_of_week);

    CREATE TABLE IF NOT EXISTS semesters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      description TEXT,
      midterm_start_date TEXT,
      midterm_end_date TEXT,
      final_start_date TEXT,
      final_end_date TEXT,
      makeup_start_date TEXT,
      makeup_end_date TEXT,
      date_overrides TEXT DEFAULT '{}',
      is_active INTEGER DEFAULT 1,
      created_at TEXT
    );

    CREATE TABLE IF NOT EXISTS acknowledged_conflicts (
      id TEXT PRIMARY KEY,
      acknowledged_at TEXT,
      confirmer TEXT DEFAULT '관리자',
      reason TEXT
    );

    CREATE TABLE IF NOT EXISTS system_auth (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      token TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      action TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT '대관',
      target_id TEXT,
      target_title TEXT,
      details TEXT,
      operator TEXT NOT NULL DEFAULT '관리자',
      ip_address TEXT DEFAULT '127.0.0.1',
      timestamp TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_log_timestamp ON activity_logs(timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_log_category ON activity_logs(category);
  `);

  // Migration check: Ensure program_type exists on existing regular_classes table
  try {
    const cols = db.prepare("PRAGMA table_info(regular_classes)").all();
    if (!cols.some(c => c.name === 'program_type')) {
      db.exec("ALTER TABLE regular_classes ADD COLUMN program_type TEXT DEFAULT '학부'");
      console.log('[SQLite] Migrated regular_classes: added program_type column');
    }
  } catch (e) {
    console.error('[SQLite] Error checking/adding program_type column:', e);
  }

  // Migration check: Ensure academic schedule columns exist on existing semesters table
  try {
    const semCols = db.prepare("PRAGMA table_info(semesters)").all();
    const semColNames = semCols.map(c => c.name);
    const newSemCols = [
      { name: 'midterm_start_date', type: 'TEXT' },
      { name: 'midterm_end_date', type: 'TEXT' },
      { name: 'final_start_date', type: 'TEXT' },
      { name: 'final_end_date', type: 'TEXT' },
      { name: 'makeup_start_date', type: 'TEXT' },
      { name: 'makeup_end_date', type: 'TEXT' },
      { name: 'date_overrides', type: "TEXT DEFAULT '{}'" },
    ];
    for (const col of newSemCols) {
      if (!semColNames.includes(col.name)) {
        db.exec(`ALTER TABLE semesters ADD COLUMN ${col.name} ${col.type}`);
        console.log(`[SQLite] Migrated semesters: added ${col.name} column`);
      }
    }
  } catch (e) {
    console.error('[SQLite] Error checking/adding columns to semesters:', e);
  }

  // Migration check: Ensure confirmer and reason exist on existing acknowledged_conflicts table
  try {
    const ackCols = db.prepare("PRAGMA table_info(acknowledged_conflicts)").all();
    const ackColNames = ackCols.map(c => c.name);
    if (!ackColNames.includes('confirmer')) {
      db.exec("ALTER TABLE acknowledged_conflicts ADD COLUMN confirmer TEXT DEFAULT '관리자'");
      console.log('[SQLite] Migrated acknowledged_conflicts: added confirmer column');
    }
    if (!ackColNames.includes('reason')) {
      db.exec("ALTER TABLE acknowledged_conflicts ADD COLUMN reason TEXT");
      console.log('[SQLite] Migrated acknowledged_conflicts: added reason column');
    }
  } catch (e) {
    console.error('[SQLite] Error checking/adding columns to acknowledged_conflicts:', e);
  }

  // Migration check: Ensure category exists on existing reservations table
  try {
    const resCols = db.prepare("PRAGMA table_info(reservations)").all();
    const resColNames = resCols.map(c => c.name);
    if (!resColNames.includes('category')) {
      db.exec("ALTER TABLE reservations ADD COLUMN category TEXT DEFAULT '대관'");
      console.log('[SQLite] Migrated reservations: added category column');
    }
  } catch (e) {
    console.error('[SQLite] Error checking/adding category column to reservations:', e);
  }

  // Migration check: Ensure ip_address exists on existing activity_logs table
  try {
    const logCols = db.prepare("PRAGMA table_info(activity_logs)").all();
    if (logCols.length > 0 && !logCols.some(c => c.name === 'ip_address')) {
      db.exec("ALTER TABLE activity_logs ADD COLUMN ip_address TEXT DEFAULT '127.0.0.1'");
      console.log('[SQLite] Migrated activity_logs: added ip_address column');
    }
  } catch (e) {
    console.error('[SQLite] Error checking/adding ip_address column to activity_logs:', e);
  }
}

// Auto-run schema initialization
initSchema();
