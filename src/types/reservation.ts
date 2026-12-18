export interface Room {
  id: string;
  name: string;
  code: string;
  building: string;
  floor: number;
  capacity: number;
  type: string;
  tags: string[];
  isVisible?: boolean; // 시간표 매트릭스 뷰 상시 노출 여부 (기본: true)
  isBookable?: boolean; // 대관 신청 가능 여부 (대관 불가 호실은 false, 기본: true)
  hasProjector?: boolean; // 빔프로젝터 보유 여부
  hasTv?: boolean; // TV / 대형 디스플레이 보유 여부
}

export interface RoomInput {
  id?: string;
  name: string;
  code?: string;
  building?: string;
  floor: number;
  capacity: number;
  type: string;
  tags?: string[];
  isVisible?: boolean;
  isBookable?: boolean;
  hasProjector?: boolean;
  hasTv?: boolean;
}

export interface BatchReservationResult {
  totalCount: number;
  successCount: number;
  failedCount: number;
  results: { date: string; success: boolean; error?: string }[];
}

export interface Semester {
  id: string; // e.g. '2026-2'
  name: string; // e.g. '2026학년도 2학기'
  startDate: string; // 'YYYY-MM-DD'
  endDate: string; // 'YYYY-MM-DD'
  description?: string;
  midtermStartDate?: string;
  midtermEndDate?: string;
  finalStartDate?: string;
  finalEndDate?: string;
  makeupStartDate?: string;
  makeupEndDate?: string;
  dateOverrides?: Record<string, string>; // e.g. { "2026-12-16": "월" }
}

export interface AcknowledgedConflict {
  id: string;
  acknowledgedAt?: string;
  confirmer?: string;
  reason?: string;
}

export interface ConflictItem {
  id: string;
  roomId: string;
  date: string;
  startTime: string;
  endTime: string;
  type: 'class_overlap' | 'reservation_collision';
  title: string;
  description: string;
  isAcknowledged?: boolean; // 확인 완료 여부
  acknowledgedAt?: string;
  confirmer?: string;
  reason?: string;
  reservation?: Reservation;
  collidingReservation?: Reservation;
  regularClass?: RegularClass;
}

export interface ConflictSummary {
  classOverlapCount: number;
  reservationCollisionCount: number;
  totalConflictCount: number;
  unacknowledgedCount: number;
  acknowledgedCount: number;
  unacknowledgedClassOverlapCount: number;
  unacknowledgedReservationCollisionCount: number;
  todayConflictCount: number;
  todayUnacknowledgedCount: number;
  semesterName?: string;
  items: ConflictItem[];
}

export interface RegularClass {
  id: string;
  roomId: string;
  semesterId?: string; // e.g. '2026-2'
  day: string; // '월' | '화' | '수' | '목' | '금' | '토'
  dayOfWeek: number; // 1: Mon, 2: Tue, 3: Wed, 4: Thu, 5: Fri, 6: Sat
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  courseName: string;
  courseCode: string;
  professor: string;
  programType?: '학부' | '대학원';
  rawText?: string;
}

export type ReservationCategory = '수업' | '대관' | '시험';

export interface Reservation {
  id: string;
  roomId: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  applicant: string;
  contact?: string;
  approver?: string; // 승인자 / 접수자
  purpose: string;
  memo?: string;
  rawText?: string;
  category?: ReservationCategory;
  createdAt?: string;
}

export type SlotStatus = 'empty' | 'fixed' | 'booked';

export interface MatrixCellData {
  roomId: string;
  time: string;
  status: SlotStatus;
  fixedClass?: RegularClass;
  reservation?: Reservation;
  isSpanStart?: boolean;
  spanSlots?: number;
  hasClassConflict?: boolean;
  isConflictAcknowledged?: boolean;
  isExamReservation?: boolean;
  isExamPeriod?: boolean;
}

export interface NewReservationInput {
  roomId: string;
  date: string;
  startTime: string;
  endTime: string;
  applicant: string;
  contact?: string;
  approver: string; // 승인자 (필수)
  purpose: string;
  memo?: string;
  category?: ReservationCategory;
}

export interface CollisionValidationResult {
  isValid: boolean;
  error?: string;
  conflictType?: 'regular_class' | 'reservation' | 'invalid_time' | 'missing_fields';
  conflictingItem?: RegularClass | Reservation;
  hasRegularClassWarning?: boolean;
  regularClassWarningMessage?: string;
}

export interface RegularClassInput {
  roomId: string;
  semesterId?: string;
  day: string;
  startTime: string;
  endTime: string;
  courseName: string;
  courseCode?: string;
  professor: string;
  programType?: '학부' | '대학원';
}

export type FloorFilter = 'all' | number;
export type CapacityFilter = 'all' | 30 | 50 | 80;
export type RoomTypeFilter = 'all' | 'lecture' | 'lab' | 'studio' | 'seminar';

export interface FilterState {
  floor: FloorFilter;
  capacity: CapacityFilter;
  roomType: RoomTypeFilter;
  searchQuery: string;
  showHiddenRooms?: boolean; // 상시 숨김 처리된 호실도 함께 표시
  hasProjector?: boolean; // 빔프로젝터 구비 호실만 표시
  hasTv?: boolean; // TV 구비 호실만 표시
}

export type NetworkAccessMode = 'auto_lan' | 'custom' | 'all';

export interface SystemConfig {
  systemTitle: string;
  subtitle: string;
  department: string;
  adminContact?: string;
  networkAccessMode?: NetworkAccessMode;
  allowedIpPatterns?: string;
}

export interface ServerInfo {
  port: number;
  localIps: string[];
  detectedSubnets?: string[];
  hostname: string;
  platform: string;
  isDefaultPassword: boolean;
  systemConfig: SystemConfig;
  primaryUrl: string;
  localhostUrl: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  category: '대관' | '강의실' | '시간표' | '시스템' | string;
  targetId?: string;
  targetTitle: string;
  details?: {
    canceledReservation?: Reservation;
    canceledBy?: string;
    reason?: string;
    changes?: Record<string, any>;
    prev?: any;
    next?: any;
    [key: string]: any;
  } | null;
  operator: string;
  ipAddress: string;
  timestamp: string;
}

