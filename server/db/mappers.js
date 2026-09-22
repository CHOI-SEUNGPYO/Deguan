import { getDefaultSemesterInfo } from './semesters.js';

export function mapRoomRow(row) {
  if (!row) return null;
  let tags = [];
  try {
    tags = typeof row.tags === 'string' ? JSON.parse(row.tags) : row.tags || [];
  } catch {
    tags = [];
  }
  return {
    id: row.id,
    name: row.name,
    code: row.code || row.id,
    building: row.building,
    floor: Number(row.floor),
    capacity: Number(row.capacity),
    type: row.type,
    tags,
    isVisible: row.is_visible === 1,
    isBookable: row.is_bookable === 1,
    hasProjector: row.has_projector === 1,
    hasTv: row.has_tv === 1,
  };
}

export function mapReservationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    roomId: row.room_id,
    date: row.date,
    startTime: row.start_time,
    endTime: row.end_time,
    applicant: row.applicant,
    contact: row.contact || undefined,
    approver: row.approver || '관리자',
    purpose: row.purpose,
    category: row.category || '대관',
    memo: row.memo || undefined,
    rawText: row.raw_text || undefined,
    createdAt: row.created_at,
  };
}

export function mapClassRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    roomId: row.room_id,
    semesterId: row.semester_id || getDefaultSemesterInfo().id,
    day: row.day,
    dayOfWeek: Number(row.day_of_week),
    startTime: row.start_time,
    endTime: row.end_time,
    courseName: row.course_name,
    courseCode: row.course_code || '',
    professor: row.professor,
    programType: row.program_type || '학부',
    rawText: row.raw_text || undefined,
  };
}

export function mapSemesterRow(row) {
  if (!row) return null;
  let dateOverrides = {};
  try {
    dateOverrides = typeof row.date_overrides === 'string' ? JSON.parse(row.date_overrides) : row.date_overrides || {};
  } catch {
    dateOverrides = {};
  }
  return {
    id: row.id,
    name: row.name,
    startDate: row.start_date,
    endDate: row.end_date,
    description: row.description || undefined,
    midtermStartDate: row.midterm_start_date || undefined,
    midtermEndDate: row.midterm_end_date || undefined,
    finalStartDate: row.final_start_date || undefined,
    finalEndDate: row.final_end_date || undefined,
    makeupStartDate: row.makeup_start_date || undefined,
    makeupEndDate: row.makeup_end_date || undefined,
    dateOverrides,
  };
}
