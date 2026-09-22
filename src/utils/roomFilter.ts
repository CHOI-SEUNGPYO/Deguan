import { Room, FilterState, Reservation, RegularClass } from '../types/reservation';

/**
 * Robust room classification helpers based on database type values and aliases
 */
export function isLabRoom(room: Room): boolean {
  const t = (room.type || '').toLowerCase();
  const tags = (room.tags || []).map(x => x.toLowerCase());
  return (
    t.includes('컴퓨터') ||
    t.includes('전산') ||
    t.includes('cad') ||
    t.includes('실습') ||
    tags.some(tag => tag.includes('전산') || tag.includes('cad') || tag.includes('실습') || tag.includes('컴퓨터'))
  );
}

export function isStudioRoom(room: Room): boolean {
  const t = (room.type || '').toLowerCase();
  const tags = (room.tags || []).map(x => x.toLowerCase());
  return (
    t.includes('설계') ||
    t.includes('스튜디오') ||
    t.includes('studio') ||
    tags.some(tag => tag.includes('설계') || tag.includes('스튜디오'))
  );
}

export function isSeminarRoom(room: Room): boolean {
  const t = (room.type || '').toLowerCase();
  const tags = (room.tags || []).map(x => x.toLowerCase());
  return (
    t.includes('세미나') ||
    t.includes('연구') ||
    t.includes('yb') ||
    tags.some(tag => tag.includes('세미나') || tag.includes('연구') || tag.includes('yb') || tag.includes('영배'))
  );
}

export function isLectureRoom(room: Room): boolean {
  return !isLabRoom(room) && !isStudioRoom(room) && !isSeminarRoom(room);
}

/**
 * Pure domain function to filter and sort rooms according to user filter criteria,
 * visibility rules, and natural ascending alphanumeric ordering.
 */
export function filterAndSortRooms(
  rooms: Room[],
  filters: FilterState,
  selectedDate: string,
  reservations: Reservation[],
  regularClasses: RegularClass[] = []
): Room[] {
  // Pre-calculate reserved room IDs on selectedDate in O(N) before filtering
  const reservedRoomIdsOnDate = new Set<string>();
  for (let i = 0; i < reservations.length; i++) {
    if (reservations[i].date === selectedDate) {
      reservedRoomIdsOnDate.add(reservations[i].roomId);
    }
  }

  const list = rooms.filter(room => {
    // Visibility rule: Rooms with isVisible === false are hidden UNLESS
    // (1) user toggled showHiddenRooms, OR
    // (2) user entered a search query, OR
    // (3) there is an active reservation for this room on selectedDate (dynamic reveal).
    const hasReservationOnDate = reservedRoomIdsOnDate.has(room.id);
    const isHidden = room.isVisible === false && !hasReservationOnDate;
    if (isHidden && !filters.showHiddenRooms && !filters.searchQuery.trim()) {
      return false;
    }

    // Floor filter
    if (filters.floor !== 'all' && room.floor !== filters.floor) return false;

    // Capacity filter
    if (filters.capacity !== 'all') {
      if (room.capacity < filters.capacity) return false;
    }

    // Room Type / Category filter
    if (filters.roomType !== 'all') {
      if (filters.roomType === 'lecture' && !isLectureRoom(room)) return false;
      if (filters.roomType === 'lab' && !isLabRoom(room)) return false;
      if (filters.roomType === 'studio' && !isStudioRoom(room)) return false;
      if (filters.roomType === 'seminar' && !isSeminarRoom(room)) return false;
    }

    // Equipment filters
    if (filters.hasProjector && !room.hasProjector) return false;
    if (filters.hasTv && !room.hasTv) return false;

    // Search Query filter:
    if (filters.searchQuery.trim()) {
      const rawQuery = filters.searchQuery.trim().toLowerCase();
      const cleanRoomQuery = rawQuery.replace(/(호|실)$/, '').trim();

      // 1. Smart Category Keyword Search (e.g. '전산', '컴퓨터', 'CAD', '설계', '세미나', '강의실')
      const isLabQuery =
        rawQuery.includes('전산') ||
        rawQuery.includes('컴퓨터') ||
        rawQuery.includes('cad') ||
        rawQuery.includes('캐드') ||
        rawQuery.includes('컴실') ||
        rawQuery.includes('실습');
      if (isLabQuery && isLabRoom(room)) return true;

      const isStudioQuery =
        rawQuery.includes('설계') ||
        rawQuery.includes('스튜디오') ||
        rawQuery.includes('studio');
      if (isStudioQuery && isStudioRoom(room)) return true;

      const isSeminarQuery =
        rawQuery.includes('세미나') ||
        rawQuery.includes('연구') ||
        rawQuery.includes('yb') ||
        rawQuery.includes('영배');
      if (isSeminarQuery && isSeminarRoom(room)) return true;

      const isLectureQuery =
        rawQuery.includes('일반강의') ||
        rawQuery === '강의실' ||
        rawQuery === '강의';
      if (isLectureQuery && isLectureRoom(room)) return true;

      // 2. Floor Keyword Search (e.g. '1층', '2층', '3층')
      if (rawQuery.includes('층') && `${room.floor}층`.includes(rawQuery)) {
        return true;
      }

      // 3. Room details match (name, building, code, type, tags)
      const matchRoom =
        room.name.toLowerCase().includes(rawQuery) ||
        (cleanRoomQuery && room.name.toLowerCase().includes(cleanRoomQuery)) ||
        room.building.toLowerCase().includes(rawQuery) ||
        room.type.toLowerCase().includes(rawQuery) ||
        room.tags.some(t => t.toLowerCase().includes(rawQuery));

      if (matchRoom) return true;

      // 4. Reservation match on selectedDate (applicant name, purpose, memo, approver)
      const matchReservation = reservations.some(r => {
        if (r.roomId !== room.id || r.date !== selectedDate) return false;
        return (
          (r.applicant && r.applicant.toLowerCase().includes(rawQuery)) ||
          (r.purpose && r.purpose.toLowerCase().includes(rawQuery)) ||
          (r.memo && r.memo.toLowerCase().includes(rawQuery)) ||
          (r.approver && r.approver.toLowerCase().includes(rawQuery))
        );
      });

      if (matchReservation) return true;

      // 5. Regular class match (course name, professor, course code)
      const matchClass = regularClasses.some(c => {
        if (c.roomId !== room.id) return false;
        return (
          (c.courseName && c.courseName.toLowerCase().includes(rawQuery)) ||
          (c.professor && c.professor.toLowerCase().includes(rawQuery)) ||
          (c.courseCode && c.courseCode.toLowerCase().includes(rawQuery))
        );
      });

      if (matchClass) return true;

      return false;
    }

    return true;
  });

  // Natural sort: Floor ascending, then natural numerical room name ascending (e.g. 101, 102, 110)
  return [...list].sort((a, b) => {
    if (a.floor !== b.floor) return a.floor - b.floor;
    return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });
  });
}
