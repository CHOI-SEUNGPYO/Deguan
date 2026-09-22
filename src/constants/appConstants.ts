/**
 * Centralized Application Constants & Domain Configurations
 * Adheres to Clean Architecture principles by eliminating magic numbers and hardcoded strings.
 */

// Default building fallback
export const DEFAULT_BUILDING = '건축관';

// Room Types officially recognized in the architecture department
export const ROOM_TYPES = {
  LECTURE: '일반강의실',
  LAB: '컴퓨터실습실',
  STUDIO: '설계실',
  SEMINAR: '연구/세미나실',
} as const;

export const ROOM_TYPE_OPTIONS = [
  ROOM_TYPES.LECTURE,
  ROOM_TYPES.LAB,
  ROOM_TYPES.STUDIO,
  ROOM_TYPES.SEMINAR,
] as const;

// Default Room Capacity
export const DEFAULT_ROOM_CAPACITY = 30;

// Default Slot Duration & Validation Constraints
export const MIN_RESERVATION_DURATION_MINUTES = 30;
export const DEFAULT_SLOT_HEIGHT_PX = 48;

// Local Storage & Session Keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'deguan_session_token',
} as const;

// Excel Export Metadata Configuration
export const EXCEL_CONFIG = {
  SHEET_NAME: '대관관리대장',
  TITLE_PREFIX: '🏛️ 건축학과 강의실 대관 관리 대장',
  DEFAULT_FILE_PREFIX: '대관내역',
} as const;
