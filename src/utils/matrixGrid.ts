import { Room, RegularClass, Reservation, Semester, MatrixCellData } from '../types/reservation';
import { TIME_SLOTS, timeToMinutes, getEffectiveDayOfWeek, getExamPeriodStatus } from './dateTime';

export interface DashboardStats {
  totalSlots: number;
  fixedSlots: number;
  bookedSlots: number;
  overlapSlots: number;
  emptySlots: number;
  utilizationRate: number;
  roomCount: number;
  todayReservationsCount: number;
}

interface ParsedScheduleItem<T> {
  item: T;
  sMin: number;
  eMin: number;
}

// Pre-calculate slot minutes array once at module level (O(1) runtime lookup)
const SLOT_MINUTES_MAP = TIME_SLOTS.map(time => timeToMinutes(time));

/**
 * Pure domain function to build the 2D time matrix grid for a selected date:
 * - Room rows x 30-min time columns
 * - Prioritizes reservations on top of regular classes
 * - Calculates consecutive horizontal slot spans (spanSlots)
 * - Identifies conflicts and acknowledged states
 * Optimized algorithmically using Map hashing, pre-computed minutes, and Set lookup.
 */
export function computeMatrixGrid(
  selectedDate: string,
  filteredRooms: Room[],
  regularClasses: RegularClass[],
  reservations: Reservation[],
  activeSemester: Semester | null,
  acknowledgedConflictIds: string[]
): Record<string, Record<string, MatrixCellData>> {
  // Check academic exam period & effective schedule day (accounting for makeup date overrides)
  const { isExamPeriod } = getExamPeriodStatus(selectedDate, activeSemester);
  const { dayName: effectiveDayName, dayIndex: effectiveDayIndex } = getEffectiveDayOfWeek(
    selectedDate,
    activeSemester?.dateOverrides
  );

  const ackSet = new Set(acknowledgedConflictIds);

  // 1. Filter and pre-parse regular classes for the day (O(C))
  const dayClassesMap = new Map<string, ParsedScheduleItem<RegularClass>[]>();
  if (activeSemester && effectiveDayIndex >= 0 && effectiveDayIndex <= 6) {
    for (const c of regularClasses) {
      if ((!c.semesterId || c.semesterId === activeSemester.id) && (c.day === effectiveDayName || c.dayOfWeek === effectiveDayIndex)) {
        // Exam Period Rule: Undergraduate classes do NOT occur during midterm/final exams.
        // Graduate classes ('대학원') DO occur and must remain visible.
        if (isExamPeriod && c.programType !== '대학원') {
          continue;
        }

        let list = dayClassesMap.get(c.roomId);
        if (!list) {
          list = [];
          dayClassesMap.set(c.roomId, list);
        }
        list.push({
          item: c,
          sMin: timeToMinutes(c.startTime),
          eMin: timeToMinutes(c.endTime),
        });
      }
    }
  }

  // 2. Filter and pre-parse reservations for the selected date (O(V))
  const dayReservationsMap = new Map<string, ParsedScheduleItem<Reservation>[]>();
  for (const r of reservations) {
    if (r.date === selectedDate) {
      let list = dayReservationsMap.get(r.roomId);
      if (!list) {
        list = [];
        dayReservationsMap.set(r.roomId, list);
      }
      list.push({
        item: r,
        sMin: timeToMinutes(r.startTime),
        eMin: timeToMinutes(r.endTime),
      });
    }
  }

  const checkIsExamReservation = (res: Reservation) => {
    if (res.category === '시험') return true;
    if (res.category === '수업' || res.category === '대관') return false;
    if (isExamPeriod) return true;
    const p = (res.purpose || '').toLowerCase();
    const m = (res.memo || '').toLowerCase();
    return p.includes('시험') || p.includes('중간고사') || p.includes('기말고사') || p.includes('평가') || p.includes('테스트') ||
           m.includes('시험') || m.includes('중간고사') || m.includes('기말고사');
  };

  // 3. Construct 2D grid (O(R * S))
  const grid: Record<string, Record<string, MatrixCellData>> = {};

  for (const room of filteredRooms) {
    grid[room.id] = {};
    const roomClasses = dayClassesMap.get(room.id) || [];
    const roomReservations = dayReservationsMap.get(room.id) || [];

    for (let tIdx = 0; tIdx < TIME_SLOTS.length; tIdx++) {
      const time = TIME_SLOTS[tIdx];
      const tMin = SLOT_MINUTES_MAP[tIdx];

      // Find active reservation at tMin
      let parsedReservation: ParsedScheduleItem<Reservation> | null = null;
      for (const pr of roomReservations) {
        if (tMin >= pr.sMin && tMin < pr.eMin) {
          parsedReservation = pr;
          break;
        }
      }

      // Find active regular class at tMin
      let parsedClass: ParsedScheduleItem<RegularClass> | null = null;
      for (const pc of roomClasses) {
        if (tMin >= pc.sMin && tMin < pc.eMin) {
          parsedClass = pc;
          break;
        }
      }

      // PRIORITY 1: Reservation on top
      if (parsedReservation) {
        const reservation = parsedReservation.item;
        const isExamReservation = checkIsExamReservation(reservation);
        const prevCell = tIdx > 0 ? grid[room.id][TIME_SLOTS[tIdx - 1]] : null;
        const isSpanStart = !prevCell || prevCell.status !== 'booked' || prevCell.reservation?.id !== reservation.id;

        let spanSlots = 1;
        if (isSpanStart) {
          let count = 0;
          for (let i = tIdx; i < TIME_SLOTS.length; i++) {
            if (SLOT_MINUTES_MAP[i] >= parsedReservation.eMin) break;
            count++;
          }
          spanSlots = Math.max(1, count);
        }

        const fixedClass = parsedClass?.item;
        const isConflictAcknowledged = !fixedClass
          ? false
          : ackSet.has(`OVERLAP_${reservation.id}_${fixedClass.id}`) || ackSet.has(reservation.id);

        grid[room.id][time] = {
          roomId: room.id,
          time,
          status: 'booked',
          reservation,
          fixedClass,
          hasClassConflict: !!fixedClass,
          isConflictAcknowledged,
          isExamReservation,
          isExamPeriod,
          isSpanStart,
          spanSlots,
        };
        continue;
      }

      // PRIORITY 2: Regular fixed class
      if (parsedClass) {
        const fixedClass = parsedClass.item;
        const prevCell = tIdx > 0 ? grid[room.id][TIME_SLOTS[tIdx - 1]] : null;
        const isSpanStart = !prevCell || prevCell.status !== 'fixed' || prevCell.fixedClass?.id !== fixedClass.id;

        let spanSlots = 1;
        if (isSpanStart) {
          let count = 0;
          for (let i = tIdx; i < TIME_SLOTS.length; i++) {
            const sMin = SLOT_MINUTES_MAP[i];
            if (sMin >= parsedClass.eMin) break;

            // Stop span if a reservation starts on this slot
            let hasRes = false;
            for (const r of roomReservations) {
              if (sMin >= r.sMin && sMin < r.eMin) {
                hasRes = true;
                break;
              }
            }
            if (hasRes) break;
            count++;
          }
          spanSlots = Math.max(1, count);
        }

        grid[room.id][time] = {
          roomId: room.id,
          time,
          status: 'fixed',
          fixedClass,
          isExamPeriod,
          isSpanStart,
          spanSlots,
        };
        continue;
      }

      // Empty slot
      grid[room.id][time] = {
        roomId: room.id,
        time,
        status: 'empty',
        isExamPeriod,
      };
    }
  }

  return grid;
}

/**
 * Computes dashboard statistics (utilization rate, booked/fixed/empty slots count)
 */
export function computeDashboardStats(
  filteredRooms: Room[],
  matrixData: Record<string, Record<string, MatrixCellData>>,
  reservations: Reservation[],
  selectedDate: string
): DashboardStats {
  const totalSlots = filteredRooms.length * TIME_SLOTS.length;
  let fixedSlots = 0;
  let bookedSlots = 0;
  let overlapSlots = 0;

  filteredRooms.forEach(room => {
    TIME_SLOTS.forEach(time => {
      const cell = matrixData[room.id]?.[time];
      if (cell?.status === 'fixed') fixedSlots++;
      else if (cell?.status === 'booked') {
        bookedSlots++;
        if (cell.hasClassConflict) overlapSlots++;
      }
    });
  });

  const emptySlots = Math.max(0, totalSlots - fixedSlots - bookedSlots);
  const utilizationRate =
    totalSlots > 0 ? Math.round(((fixedSlots + bookedSlots) / totalSlots) * 100) : 0;

  return {
    totalSlots,
    fixedSlots,
    bookedSlots,
    overlapSlots,
    emptySlots,
    utilizationRate,
    roomCount: filteredRooms.length,
    todayReservationsCount: reservations.filter(r => r.date === selectedDate).length,
  };
}
