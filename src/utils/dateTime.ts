import { Semester } from '../types/reservation';

// All 30-minute intervals from 08:00 to 21:00
export const TIME_SLOTS: string[] = [
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
  '11:00', '11:30', '12:00', '12:30', '13:00', '13:30',
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30',
  '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
  '20:00', '20:30', '21:00',
];

export const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

/**
 * Converts 'HH:mm' time string into minutes from midnight
 */
export function timeToMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Checks whether two time intervals [startA, endA) and [startB, endB) overlap
 */
export function isTimeOverlapping(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = timeToMinutes(startA);
  const eA = timeToMinutes(endA);
  const sB = timeToMinutes(startB);
  const eB = timeToMinutes(endB);
  return sA < eB && sB < eA;
}

/**
 * Formats a Date object to local 'YYYY-MM-DD' format without UTC timezone skew
 */
export function formatDateToString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds or subtracts days from a 'YYYY-MM-DD' date string safely in local time
 */
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d + days, 12, 0, 0);
  return formatDateToString(date);
}

/**
 * Returns Korean day name ('월', '화', ...) and dayIndex (0 = Sun, 1 = Mon, ...) for a given 'YYYY-MM-DD'
 */
export function getDayOfWeekFromDate(dateStr: string): { dayName: string; dayIndex: number } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12, 0, 0);
  const dayIndex = date.getDay();
  return {
    dayName: DAY_NAMES[dayIndex],
    dayIndex,
  };
}

/**
 * Returns today's date in local 'YYYY-MM-DD' format
 */
export function getTodayDateString(): string {
  return formatDateToString(new Date());
}

/**
 * Dynamically computes Korean university academic semester info based on the provided date (defaults to now)
 * - Semester 1: March 2 ~ June 20
 * - Semester 2: September 1 ~ December 21
 */
export function getDefaultSemester(d = new Date()): Semester {
  const year = d.getFullYear();
  const month = d.getMonth() + 1; // 1-12
  const semesterNum = month >= 8 ? 2 : 1;
  const startDate = semesterNum === 2 ? `${year}-09-01` : `${year}-03-02`;
  const endDate = semesterNum === 2 ? `${year}-12-21` : `${year}-06-20`;
  return {
    id: `${year}-${semesterNum}`,
    name: `${year}학년도 ${semesterNum}학기`,
    startDate,
    endDate,
    description: `${year}학년도 ${semesterNum}학기 정규 수업 일정 (16주)`,
  };
}

export const DEFAULT_SEMESTERS: Semester[] = [getDefaultSemester()];

/**
 * Formats an ISO timestamp (e.g. '2026-09-14T04:38:09.096Z') to local Korean format ('YYYY-MM-DD HH:mm')
 * If invalid or null, returns a safe fallback.
 */
export function formatDateTime(isoStr?: string | null): string {
  if (!isoStr) return '-';
  try {
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return '-';
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  } catch {
    return '-';
  }
}

/**
 * Resolves the effective day of the week for a given date, accounting for academic semester dateOverrides (e.g. make-up week schedule shifts).
 */
export function getEffectiveDayOfWeek(
  dateStr: string,
  dateOverrides?: Record<string, string>
): { dayName: string; dayIndex: number; isOverridden: boolean } {
  const overriddenDay = dateOverrides?.[dateStr];
  if (overriddenDay) {
    const dayMap: Record<string, number> = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 };
    const dayIndex = dayMap[overriddenDay] ?? getDayOfWeekFromDate(dateStr).dayIndex;
    return { dayName: overriddenDay, dayIndex, isOverridden: true };
  }
  const dow = getDayOfWeekFromDate(dateStr);
  return { dayName: dow.dayName, dayIndex: dow.dayIndex, isOverridden: false };
}

/**
 * Checks whether a given date falls within midterm or final examination periods.
 */
export function getExamPeriodStatus(
  dateStr: string,
  semester?: Semester | null
): { isExamPeriod: boolean; isMidterm: boolean; isFinal: boolean } {
  if (!semester) return { isExamPeriod: false, isMidterm: false, isFinal: false };
  const isMidterm = !!(semester.midtermStartDate && semester.midtermEndDate &&
    dateStr >= semester.midtermStartDate && dateStr <= semester.midtermEndDate);
  const isFinal = !!(semester.finalStartDate && semester.finalEndDate &&
    dateStr >= semester.finalStartDate && dateStr <= semester.finalEndDate);
  return { isExamPeriod: isMidterm || isFinal, isMidterm, isFinal };
}


