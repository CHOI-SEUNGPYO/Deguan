import {
  Room,
  NewReservationInput,
  CollisionValidationResult,
  Reservation,
  RegularClass,
  Semester,
  ConflictSummary,
  ConflictItem,
} from '../types/reservation';
import {
  timeToMinutes,
  isTimeOverlapping,
  getDayOfWeekFromDate,
  getDefaultSemester,
  getEffectiveDayOfWeek,
  getExamPeriodStatus,
} from './dateTime';

/**
 * Validates a single reservation input against room bookability, required fields,
 * academic classes, and existing reservations.
 */
export function validateReservationInput(
  input: NewReservationInput,
  rooms: Room[],
  regularClasses: RegularClass[],
  reservations: Reservation[],
  semesters: Semester[],
  excludeReservationId?: string
): CollisionValidationResult {
  // 0. Check if room is bookable (대관 불가 설정 호실 차단)
  const targetRoom = rooms.find(r => r.id === input.roomId);
  if (targetRoom && targetRoom.isBookable === false) {
    return {
      isValid: false,
      conflictType: 'missing_fields',
      error: `[${targetRoom.name}] 호실은 관리자에 의해 대관 불가 호실로 설정되어 있어 대관 신청이 불가능합니다. (강의실 관리에서 대관 가능으로 변경 가능)`,
    };
  }

  // 1. Validate required fields
  if (!input.roomId) {
    return { isValid: false, conflictType: 'missing_fields', error: '강의실을 선택해주세요.' };
  }
  if (!input.date) {
    return { isValid: false, conflictType: 'missing_fields', error: '대관 일자를 입력해주세요.' };
  }
  if (!input.startTime || !input.endTime) {
    return { isValid: false, conflictType: 'missing_fields', error: '시작 및 종료 시간을 지정해주세요.' };
  }
  if (!input.applicant || !input.applicant.trim()) {
    return { isValid: false, conflictType: 'missing_fields', error: '신청자 이름을 입력해주세요.' };
  }
  if (!input.approver || !input.approver.trim()) {
    return { isValid: false, conflictType: 'missing_fields', error: '승인자(대관 접수자)를 입력해주세요.' };
  }
  if (!input.purpose || !input.purpose.trim()) {
    return { isValid: false, conflictType: 'missing_fields', error: '대관 목적을 입력해주세요.' };
  }

  // 2. Validate time duration
  const sMin = timeToMinutes(input.startTime);
  const eMin = timeToMinutes(input.endTime);
  if (eMin <= sMin) {
    return {
      isValid: false,
      conflictType: 'invalid_time',
      error: '종료 시간은 시작 시간보다 최소 30분 이후여야 합니다.',
    };
  }
  if (eMin - sMin < 30) {
    return {
      isValid: false,
      conflictType: 'invalid_time',
      error: '대관 시간은 최소 30분 이상이어야 합니다.',
    };
  }

  // 3. Regular class check (Allow overlap with warning if within active semester)
  let hasRegularClassWarning = false;
  let regularClassWarningMessage: string | undefined;
  const targetSemester = semesters.find(s => input.date >= s.startDate && input.date <= s.endDate);

  if (targetSemester) {
    // Check exam period and effective day accounting for make-up shifts
    const { isExamPeriod } = getExamPeriodStatus(input.date, targetSemester);
    const { dayName: effectiveDayName, dayIndex: effectiveDayIndex } = getEffectiveDayOfWeek(
      input.date,
      targetSemester.dateOverrides
    );

    if (effectiveDayIndex >= 0 && effectiveDayIndex <= 6) {
      const roomClasses = regularClasses.filter(
        c => {
          if (c.semesterId && c.semesterId !== targetSemester.id) return false;
          if (c.roomId !== input.roomId) return false;
          if (c.day !== effectiveDayName && c.dayOfWeek !== effectiveDayIndex) return false;
          // During exam periods, undergraduate classes do NOT occur; graduate classes DO occur.
          if (isExamPeriod && c.programType !== '대학원') return false;
          return true;
        }
      );

      const collidingClass = roomClasses.find(cls =>
        isTimeOverlapping(input.startTime, input.endTime, cls.startTime, cls.endTime)
      );

      if (collidingClass) {
        hasRegularClassWarning = true;
        regularClassWarningMessage = `해당 시간대에 [${targetSemester.name}] 정규 수업 [${collidingClass.courseName}] (${collidingClass.startTime}~${collidingClass.endTime}, ${collidingClass.professor || '교수'} 담당)이 편성되어 있습니다. (정규 수업 위 중복 대관 가능)`;
      }
    }
  }

  // 4. Existing reservation collision check (Prevent double booking with another reservation)
  const roomReservations = reservations.filter(
    r => r.roomId === input.roomId && r.date === input.date && r.id !== excludeReservationId
  );

  for (const res of roomReservations) {
    if (isTimeOverlapping(input.startTime, input.endTime, res.startTime, res.endTime)) {
      return {
        isValid: false,
        conflictType: 'reservation',
        conflictingItem: res,
        error: `기존 대관 내역과 시간이 겹칩니다: [${res.applicant}] ${res.purpose} (${res.startTime}~${res.endTime})`,
      };
    }
  }

  return {
    isValid: true,
    hasRegularClassWarning,
    regularClassWarningMessage,
  };
}

/**
 * Computes the full conflict summary across the active semester:
 * - Identifies class overlaps (taking exam periods & make-up date overrides into account)
 * - Identifies reservation collisions (double bookings)
 * - Tracks acknowledged vs unacknowledged conflicts with confirmer & reason
 */
export function buildConflictSummary(
  selectedDate: string,
  activeSemester: Semester | null,
  semesters: Semester[],
  regularClasses: RegularClass[],
  reservations: Reservation[],
  acknowledgedConflicts: (string | { id: string; acknowledgedAt?: string; confirmer?: string; reason?: string })[]
): ConflictSummary {
  const targetSemester =
    activeSemester || semesters.find(s => s.id === getDefaultSemester().id) || semesters[0];

  // Reservations within the semester period (or all if no semester found)
  const semReservations = reservations.filter(r => {
    if (!targetSemester) return true;
    return r.date >= targetSemester.startDate && r.date <= targetSemester.endDate;
  });

  // Map acknowledged conflicts for fast lookup
  const ackMap = new Map<string, { id: string; acknowledgedAt?: string; confirmer?: string; reason?: string }>();
  for (const item of acknowledgedConflicts || []) {
    if (typeof item === 'string') {
      ackMap.set(item, { id: item, acknowledgedAt: '', confirmer: '관리자', reason: '' });
    } else if (item && item.id) {
      ackMap.set(item.id, item);
    }
  }

  const items: ConflictItem[] = [];

  // 1. Detect Class Overlaps across all dates in the semester
  semReservations.forEach(res => {
    const isMidterm = !!(targetSemester?.midtermStartDate && targetSemester?.midtermEndDate &&
      res.date >= targetSemester.midtermStartDate && res.date <= targetSemester.midtermEndDate);
    const isFinal = !!(targetSemester?.finalStartDate && targetSemester?.finalEndDate &&
      res.date >= targetSemester.finalStartDate && res.date <= targetSemester.finalEndDate);
    const isExamPeriod = isMidterm || isFinal;

    let effectiveDayName: string;
    let effectiveDayIndex: number;
    if (targetSemester?.dateOverrides && targetSemester.dateOverrides[res.date]) {
      effectiveDayName = targetSemester.dateOverrides[res.date];
      const dayMap: Record<string, number> = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 };
      effectiveDayIndex = dayMap[effectiveDayName] ?? getDayOfWeekFromDate(res.date).dayIndex;
    } else {
      const dow = getDayOfWeekFromDate(res.date);
      effectiveDayName = dow.dayName;
      effectiveDayIndex = dow.dayIndex;
    }

    const dayClasses =
      effectiveDayIndex >= 0 && effectiveDayIndex <= 6
        ? regularClasses.filter(
            c => {
              if (c.semesterId && targetSemester && c.semesterId !== targetSemester.id) return false;
              if (c.day !== effectiveDayName && c.dayOfWeek !== effectiveDayIndex) return false;
              // Undergraduate classes do NOT occur during exam periods; graduate classes DO occur.
              if (isExamPeriod && c.programType !== '대학원') return false;
              return true;
            }
          )
        : [];

    if (dayClasses.length > 0) {
      const collidingClass = dayClasses.find(
        c => c.roomId === res.roomId && isTimeOverlapping(res.startTime, res.endTime, c.startTime, c.endTime)
      );
      if (collidingClass) {
        const conflictId = `OVERLAP_${res.id}_${collidingClass.id}`;
        const ackObj = ackMap.get(conflictId) || ackMap.get(res.id);
        const isAcknowledged = !!ackObj;
        items.push({
          id: conflictId,
          roomId: res.roomId,
          date: res.date,
          startTime: res.startTime,
          endTime: res.endTime,
          type: 'class_overlap',
          title: `정규 수업 중복: [${collidingClass.courseName}]`,
          description: `대관 [${res.applicant}] (${res.startTime}~${res.endTime}, ${res.purpose})이 정규 수업 [${collidingClass.courseName}] (${collidingClass.startTime}~${collidingClass.endTime}, ${collidingClass.professor || '담당교수'})과 중복 편성되어 있습니다.`,
          isAcknowledged,
          acknowledgedAt: ackObj?.acknowledgedAt,
          confirmer: ackObj?.confirmer,
          reason: ackObj?.reason,
          reservation: res,
          regularClass: collidingClass,
        });
      }
    }
  });

  // 2. Detect Reservation Double Bookings within the semester
  const resByDateRoom: Record<string, Reservation[]> = {};
  semReservations.forEach(r => {
    const key = `${r.date}_${r.roomId}`;
    if (!resByDateRoom[key]) resByDateRoom[key] = [];
    resByDateRoom[key].push(r);
  });

  Object.values(resByDateRoom).forEach(group => {
    if (group.length < 2) return;
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const r1 = group[i];
        const r2 = group[j];
        if (isTimeOverlapping(r1.startTime, r1.endTime, r2.startTime, r2.endTime)) {
          const conflictId = `COLLISION_${r1.id}_${r2.id}`;
          const ackObj = ackMap.get(conflictId) || ackMap.get(r1.id) || ackMap.get(r2.id);
          const isAcknowledged = !!ackObj;
          items.push({
            id: conflictId,
            roomId: r1.roomId,
            date: r1.date,
            startTime: r1.startTime > r2.startTime ? r1.startTime : r2.startTime,
            endTime: r1.endTime < r2.endTime ? r1.endTime : r2.endTime,
            type: 'reservation_collision',
            title: `대관 상호 충돌: [${r1.applicant}] ↔ [${r2.applicant}]`,
            description: `동일 호실에 두 대관의 시간이 겹칩니다: [${r1.applicant}] (${r1.startTime}~${r1.endTime}) vs [${r2.applicant}] (${r2.startTime}~${r2.endTime})`,
            isAcknowledged,
            acknowledgedAt: ackObj?.acknowledgedAt,
            confirmer: ackObj?.confirmer,
            reason: ackObj?.reason,
            reservation: r1,
            collidingReservation: r2,
          });
        }
      }
    }
  });

  // Sort: Unacknowledged first, then date ascending, then startTime
  items.sort((a, b) => {
    if (a.isAcknowledged !== b.isAcknowledged) {
      return a.isAcknowledged ? 1 : -1;
    }
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date);
    }
    return a.startTime.localeCompare(b.startTime);
  });

  const classOverlapCount = items.filter(i => i.type === 'class_overlap').length;
  const reservationCollisionCount = items.filter(i => i.type === 'reservation_collision').length;
  const unacknowledgedCount = items.filter(i => !i.isAcknowledged).length;
  const acknowledgedCount = items.filter(i => i.isAcknowledged).length;
  const unacknowledgedClassOverlapCount = items.filter(
    i => i.type === 'class_overlap' && !i.isAcknowledged
  ).length;
  const unacknowledgedReservationCollisionCount = items.filter(
    i => i.type === 'reservation_collision' && !i.isAcknowledged
  ).length;
  const todayConflictCount = items.filter(i => i.date === selectedDate).length;
  const todayUnacknowledgedCount = items.filter(i => i.date === selectedDate && !i.isAcknowledged).length;

  return {
    classOverlapCount,
    reservationCollisionCount,
    totalConflictCount: items.length,
    unacknowledgedCount,
    acknowledgedCount,
    unacknowledgedClassOverlapCount,
    unacknowledgedReservationCollisionCount,
    todayConflictCount,
    todayUnacknowledgedCount,
    semesterName: targetSemester?.name,
    items,
  };
}
