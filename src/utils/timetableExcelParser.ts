import * as XLSX from 'xlsx';
import { Room, RoomInput } from '../types/reservation';

export interface ParsedTimetableSlot {
  courseCode: string;
  courseName: string;
  professor: string;
  day: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  rawRoom: string;
  normalizedRoomCode: string;
  targetRoomId: string;
  matchedRoom?: Room;
  isNewRoom: boolean;
}

export interface UnmatchedRoomInfo {
  roomCode: string;
  suggestedName: string;
  suggestedFloor: number;
  slotCount: number;
  suggestedRoom: RoomInput;
}

export interface ParsedTimetableResult {
  detectedSemesterName: string;
  suggestedStartDate: string;
  suggestedEndDate: string;
  totalCourses: number;
  totalSlots: number;
  slots: ParsedTimetableSlot[];
  matchedRooms: Room[];
  unmatchedRooms: UnmatchedRoomInfo[];
}

const DAY_MAP: Record<string, number> = {
  월: 1,
  화: 2,
  수: 3,
  목: 4,
  금: 5,
  토: 6,
  일: 0,
};

/**
 * Strips university building prefix (e.g. F03-, F04-, B02-, E22-, O18-)
 * but preserves room numbers with hyphens like '110-1', '326-5'.
 */
export function normalizeRoomCode(raw: string): string {
  if (!raw) return '';
  return raw.trim().replace(/^[A-Za-z]+[0-9]*-/, '');
}

/**
 * Matches an extracted room code against the system's current registered rooms.
 */
export function findMatchingRoom(roomCode: string, rooms: Room[]): Room | undefined {
  const clean = normalizeRoomCode(roomCode);
  if (!clean) return undefined;

  return rooms.find(r => {
    if (r.id === clean || r.name === clean) return true;
    if (r.code && r.code.includes(clean)) return true;
    // Match base room number before parenthesis, e.g. "201" matches "201(2층 전산실)", "106" matches "106(YB)"
    const baseId = r.id.split('(')[0].trim();
    const baseName = r.name.split('(')[0].trim();
    if (baseId === clean || baseName === clean) return true;
    return false;
  });
}

/**
 * Derives approximate floor from room code (e.g. 110 -> 1, 201 -> 2, 326 -> 3, B01 -> -1)
 */
export function deriveFloorFromRoomCode(roomCode: string): number {
  if (roomCode.startsWith('B')) return -1;
  const match = roomCode.match(/^(\d)/);
  if (match) {
    const floor = parseInt(match[1], 10);
    return isNaN(floor) ? 1 : floor;
  }
  return 1;
}

/**
 * Parses an Excel timetable file (.xls / .xlsx) from ArrayBuffer or Uint8Array.
 */
export function parseTimetableExcel(
  data: ArrayBuffer | Uint8Array,
  existingRooms: Room[]
): ParsedTimetableResult {
  const wb = XLSX.read(data, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) {
    throw new Error('시간표 엑셀 시트를 찾을 수 없습니다.');
  }

  const rows = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1 });
  if (!rows || rows.length === 0) {
    throw new Error('시간표 엑셀에 데이터가 없습니다.');
  }

  // 1. Detect semester name from top rows
  const now = new Date();
  const curYear = now.getFullYear();
  const curSem = (now.getMonth() + 1) >= 8 ? 2 : 1;
  let detectedSemesterName = `${curYear}학년도 ${curSem}학기`;
  for (let i = 0; i < Math.min(6, rows.length); i++) {
    const row = rows[i];
    if (row && Array.isArray(row)) {
      for (const cell of row) {
        if (typeof cell === 'string' && (cell.includes('학기') || cell.includes('시간표'))) {
          const cleaned = cell.replace(/시간표.*$/, '').trim();
          if (cleaned.length > 2) {
            detectedSemesterName = cleaned;
          }
          break;
        }
      }
    }
  }

  // 2. Detect column mapping from header row
  let headerRowIdx = -1;
  const colMap = { code: -1, name: -1, prof: -1, time: -1, room: -1 };

  for (let r = 0; r < Math.min(10, rows.length); r++) {
    const row = rows[r];
    if (!row || !Array.isArray(row)) continue;
    row.forEach((cell, cIdx) => {
      if (!cell) return;
      const str = String(cell).replace(/\s+/g, '');
      if (str.includes('수강번호') || str.includes('과목코드') || str.includes('학수번호')) colMap.code = cIdx;
      if (str.includes('과목명') || str.includes('교과목명')) colMap.name = cIdx;
      if (str.includes('담당교수') || str.includes('교수')) colMap.prof = cIdx;
      if (str.includes('강의시간') || str.includes('수업시간')) colMap.time = cIdx;
      if (str.includes('강의실') || str.includes('호실')) colMap.room = cIdx;
    });
    if (colMap.name !== -1 && colMap.time !== -1 && colMap.room !== -1) {
      headerRowIdx = r;
      break;
    }
  }

  if (headerRowIdx === -1) {
    throw new Error('시간표 엑셀의 헤더(과목명, 강의시간, 강의실)를 찾을 수 없습니다.');
  }

  // 3. Parse all course rows
  const slots: ParsedTimetableSlot[] = [];
  const unmatchedMap = new Map<string, UnmatchedRoomInfo>();
  const matchedRoomSet = new Set<string>();
  let totalCourses = 0;

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row[colMap.name]) continue;

    totalCourses++;
    const courseCode = colMap.code !== -1 && row[colMap.code] ? String(row[colMap.code]).trim() : '';
    const courseName = String(row[colMap.name]).trim();
    const professor = colMap.prof !== -1 && row[colMap.prof] ? String(row[colMap.prof]).trim() : '';
    const timeStr = String(row[colMap.time] || '').trim();
    const roomStr = String(row[colMap.room] || '').trim();

    // Regex for: day(s) of week + start time + end time (e.g. "월09:00-10:15", "화,목 09:00-10:15", "화목 09:00-10:15")
    const timeRegex = /([월화수목금토일,\s/]+?)\s*(\d{1,2}:\d{2})\s*[-~]\s*(\d{1,2}:\d{2})/g;
    const timeMatches: { day: string; startTime: string; endTime: string }[] = [];
    let m: RegExpExecArray | null;
    while ((m = timeRegex.exec(timeStr)) !== null) {
      const sTime = m[2].length === 4 ? `0${m[2]}` : m[2];
      const eTime = m[3].length === 4 ? `0${m[3]}` : m[3];
      const matchedDays = m[1].match(/[월화수목금토일]/g) || [];
      for (const d of matchedDays) {
        timeMatches.push({ day: d, startTime: sTime, endTime: eTime });
      }
    }

    const roomTokens = roomStr.split(/\s+/).filter(Boolean);

    timeMatches.forEach((t, idx) => {
      const rawRoom = roomTokens[idx] || roomTokens[0] || '';
      const cleanCode = normalizeRoomCode(rawRoom);
      const matched = findMatchingRoom(cleanCode, existingRooms);

      const slot: ParsedTimetableSlot = {
        courseCode,
        courseName,
        professor,
        day: t.day,
        dayOfWeek: DAY_MAP[t.day] ?? 1,
        startTime: t.startTime,
        endTime: t.endTime,
        rawRoom,
        normalizedRoomCode: cleanCode,
        targetRoomId: matched ? matched.id : cleanCode,
        matchedRoom: matched,
        isNewRoom: !matched,
      };

      slots.push(slot);

      if (matched) {
        matchedRoomSet.add(matched.id);
      } else if (cleanCode) {
        if (!unmatchedMap.has(cleanCode)) {
          const floor = deriveFloorFromRoomCode(cleanCode);
          unmatchedMap.set(cleanCode, {
            roomCode: cleanCode,
            suggestedName: cleanCode,
            suggestedFloor: floor,
            slotCount: 1,
            suggestedRoom: {
              id: cleanCode,
              name: cleanCode,
              floor,
              capacity: 30,
              type: cleanCode.includes('설계') || cleanCode.includes('326') ? '설계실' : '일반강의실',
              tags: [`${floor}층`],
            },
          });
        } else {
          unmatchedMap.get(cleanCode)!.slotCount++;
        }
      }
    });
  }

  const matchedRooms = existingRooms.filter(r => matchedRoomSet.has(r.id));
  const unmatchedRooms = Array.from(unmatchedMap.values()).sort((a, b) => b.slotCount - a.slotCount);

  // Suggested dates for Korean semesters
  const yearMatch = detectedSemesterName.match(/(\d{4})/);
  const detectedYear = yearMatch ? parseInt(yearMatch[1], 10) : new Date().getFullYear();
  const isSecondSemester = detectedSemesterName.includes('2학기');
  const suggestedStartDate = isSecondSemester ? `${detectedYear}-09-01` : `${detectedYear}-03-02`;
  const suggestedEndDate = isSecondSemester ? `${detectedYear}-12-21` : `${detectedYear}-06-20`;

  return {
    detectedSemesterName,
    suggestedStartDate,
    suggestedEndDate,
    totalCourses,
    totalSlots: slots.length,
    slots,
    matchedRooms,
    unmatchedRooms,
  };
}
