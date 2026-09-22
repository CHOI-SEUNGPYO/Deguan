import { db } from './connection.js';

export function getDefaultSemesterInfo(d = new Date()) {
  const year = d.getFullYear();
  const month = d.getMonth() + 1;
  const semNum = month >= 8 ? 2 : 1;
  const startDate = semNum === 2 ? `${year}-09-01` : `${year}-03-02`;
  const endDate = semNum === 2 ? `${year}-12-21` : `${year}-06-20`;
  return {
    id: `${year}-${semNum}`,
    name: `${year}학년도 ${semNum}학기`,
    startDate,
    endDate,
    description: `${year}학년도 ${semNum}학기 정규 수업 일정 (16주)`,
  };
}

export function initDefaultSemester() {
  try {
    const semCount = db.prepare('SELECT COUNT(*) as count FROM semesters').get().count;
    if (semCount === 0) {
      const defSem = getDefaultSemesterInfo();
      const insertSemester = db.prepare(`
        INSERT OR REPLACE INTO semesters (id, name, start_date, end_date, description, is_active, created_at)
        VALUES (@id, @name, @startDate, @endDate, @description, 1, @createdAt)
      `);
      insertSemester.run({
        id: defSem.id,
        name: defSem.name,
        startDate: defSem.startDate,
        endDate: defSem.endDate,
        description: defSem.description,
        createdAt: new Date().toISOString(),
      });
    }
  } catch (err) {
    console.error('[Semesters] Failed to initialize default semester:', err);
  }
}

// Auto-run initialization
initDefaultSemester();

export function saveSemester(semester) {
  const stmt = db.prepare(`
    INSERT INTO semesters (
      id, name, start_date, end_date, description,
      midterm_start_date, midterm_end_date,
      final_start_date, final_end_date,
      makeup_start_date, makeup_end_date,
      date_overrides,
      is_active, created_at
    )
    VALUES (
      @id, @name, @startDate, @endDate, @description,
      @midtermStartDate, @midtermEndDate,
      @finalStartDate, @finalEndDate,
      @makeupStartDate, @makeupEndDate,
      @dateOverrides,
      1, @createdAt
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      start_date = excluded.start_date,
      end_date = excluded.end_date,
      description = excluded.description,
      midterm_start_date = excluded.midterm_start_date,
      midterm_end_date = excluded.midterm_end_date,
      final_start_date = excluded.final_start_date,
      final_end_date = excluded.final_end_date,
      makeup_start_date = excluded.makeup_start_date,
      makeup_end_date = excluded.makeup_end_date,
      date_overrides = excluded.date_overrides
  `);
  stmt.run({
    id: semester.id,
    name: semester.name,
    startDate: semester.startDate,
    endDate: semester.endDate,
    description: semester.description || '',
    midtermStartDate: semester.midtermStartDate || null,
    midtermEndDate: semester.midtermEndDate || null,
    finalStartDate: semester.finalStartDate || null,
    finalEndDate: semester.finalEndDate || null,
    makeupStartDate: semester.makeupStartDate || null,
    makeupEndDate: semester.makeupEndDate || null,
    dateOverrides: typeof semester.dateOverrides === 'object' ? JSON.stringify(semester.dateOverrides) : (semester.dateOverrides || '{}'),
    createdAt: new Date().toISOString(),
  });
  return semester;
}

export function deleteSemester(id) {
  const info = db.prepare('DELETE FROM semesters WHERE id = ?').run(id);
  return info.changes > 0;
}
