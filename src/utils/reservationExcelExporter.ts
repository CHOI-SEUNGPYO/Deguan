import * as XLSX from 'xlsx';
import { Reservation, Room, Semester, RegularClass } from '../types/reservation';
import { formatDateTime, getDayOfWeekFromDate, formatDateToString } from './dateTime';
import { EXCEL_CONFIG } from '../constants/appConstants';

export interface ExportReservationsOptions {
  reservations: Reservation[];
  rooms: Room[];
  activeSemester?: Semester | null;
  regularClasses?: RegularClass[];
  customTitle?: string;
}

/**
 * Exports exclusively reservation data into a standardized, official Excel (.xlsx) document.
 * Features:
 * - Clean document header with academic semester/period and generation timestamp
 * - Full reservation details: 접수일시 (createdAt), 대관일자, 시간, 호실, 장소, 내용, 신청자, 연락처, 승인자, 메모 등
 * - Chronological ascending sort
 * - Auto column widths for clean readability and printing
 */
export function exportReservationsToExcel({
  reservations,
  rooms,
  activeSemester,
  regularClasses = [],
  customTitle,
}: ExportReservationsOptions): void {
  // 1. Room lookup map for fast O(1) resolution
  const roomMap = new Map<string, Room>();
  for (const r of rooms) {
    roomMap.set(r.id, r);
  }

  // 2. Sort reservations chronologically: date ASC -> startTime ASC -> roomId ASC
  const sortedReservations = [...reservations].sort((a, b) => {
    const dDiff = a.date.localeCompare(b.date);
    if (dDiff !== 0) return dDiff;
    const tDiff = a.startTime.localeCompare(b.startTime);
    if (tDiff !== 0) return tDiff;
    return a.roomId.localeCompare(b.roomId, undefined, { numeric: true });
  });

  // 3. Document Title & Header Meta
  const now = new Date();
  const exportDateTimeStr = formatDateTime(now.toISOString());
  const semesterStr = activeSemester
    ? `${activeSemester.name} (${activeSemester.startDate} ~ ${activeSemester.endDate})`
    : '전체 운영 기간 (학기 외 포함)';

  const titleRow = [customTitle || EXCEL_CONFIG.TITLE_PREFIX];
  const semesterRow = [`운영 기간 / 기준 학기: ${semesterStr}`];
  const metaRow = [
    `출력 일시: ${exportDateTimeStr} | 총 등록 대관: ${sortedReservations.length}건 | 관리 부서: 건축학과 행정실`,
  ];
  const emptyRow: string[] = [];

  // 4. Column Header Names
  const headerRow = [
    '연번',
    '대관 접수일시',
    '대관 일자',
    '대관 시간',
    '대관 장소 (호실)',
    '호실 구분',
    '건물 및 층수',
    '행사 / 대관 목적 (내용)',
    '신청자',
    '연락처',
    '승인자 / 접수자',
    '수업 중복 여부',
    '비고 / 메모',
  ];

  // 5. Data Rows
  const dataRows = sortedReservations.map((res, index) => {
    const room = roomMap.get(res.roomId);
    const rawRoomName = room ? room.name : res.roomId;
    const roomName = rawRoomName.endsWith('호') || rawRoomName.includes('(')
      ? rawRoomName
      : `${rawRoomName}호`;
    const roomType = room ? room.type : '일반강의실';
    const buildingFloor = room ? `${room.building} ${room.floor}층` : '-';
    const { dayName } = getDayOfWeekFromDate(res.date);
    const dateFormatted = `${res.date} (${dayName})`;
    const timeFormatted = `${res.startTime} ~ ${res.endTime}`;
    const createdAtFormatted = formatDateTime(res.createdAt);

    // Check if overlaps with regular class
    const isClassOverlap = regularClasses.some(c => {
      if (c.roomId !== res.roomId) return false;
      if (c.day !== dayName) return false;
      return res.startTime < c.endTime && c.startTime < res.endTime;
    });
    const overlapStatus = isClassOverlap ? '수업 중복 대관' : '일반 대관';

    return [
      index + 1,
      createdAtFormatted,
      dateFormatted,
      timeFormatted,
      roomName,
      roomType,
      buildingFloor,
      res.purpose || '(내용 없음)',
      res.applicant || '-',
      res.contact || '-',
      res.approver || '관리자',
      overlapStatus,
      res.memo || '',
    ];
  });

  // 6. Assemble Worksheet AOA (Array of Arrays)
  const worksheetData = [
    titleRow,
    semesterRow,
    metaRow,
    emptyRow,
    headerRow,
    ...dataRows,
  ];

  const ws = XLSX.utils.aoa_to_sheet(worksheetData);

  // 7. Column Widths configuration for printing / viewing
  ws['!cols'] = [
    { wch: 6 },  // 연번
    { wch: 18 }, // 대관 접수일시 (YYYY-MM-DD HH:mm)
    { wch: 15 }, // 대관 일자
    { wch: 15 }, // 대관 시간
    { wch: 16 }, // 대관 장소
    { wch: 15 }, // 호실 구분
    { wch: 14 }, // 건물 및 층수
    { wch: 28 }, // 행사 / 대관 목적
    { wch: 12 }, // 신청자
    { wch: 16 }, // 연락처
    { wch: 14 }, // 승인자
    { wch: 16 }, // 수업 중복 여부
    { wch: 25 }, // 메모
  ];

  // 8. Create Workbook and Trigger Instant Download
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, EXCEL_CONFIG.SHEET_NAME);

  const dateFileTag = formatDateToString(now).replace(/-/g, '');
  const semFileTag = activeSemester ? activeSemester.id : '전체';
  const fileName = `${EXCEL_CONFIG.DEFAULT_FILE_PREFIX}_${semFileTag}_${dateFileTag}.xlsx`;

  XLSX.writeFile(wb, fileName);
}
