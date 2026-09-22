import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Room,
  RoomInput,
  BatchReservationResult,
  RegularClass,
  Reservation,
  NewReservationInput,
  CollisionValidationResult,
  RegularClassInput,
  FilterState,
  Semester,
  AcknowledgedConflict,
  SystemConfig,
  ServerInfo,
} from '../types/reservation';
import {
  fetchAllServerData,
  apiCreateReservation,
  apiUpdateReservation,
  apiDeleteReservation,
  apiBatchCreateReservations,
  apiCreateRoom,
  apiUpdateRoom,
  apiDeleteRoom,
  apiCreateClass,
  apiUpdateClass,
  apiDeleteClass,
  apiDeleteAllClasses,
  apiBatchImportTimetable,
  apiSaveSemester,
  apiDeleteSemester,
  apiToggleConflict,
  apiImportBackup,
  apiResetAllData,
  apiUpdateConfig,
  apiGetServerInfo,
} from '../services/api';

// Domain utilities re-exported for full backward compatibility
export {
  TIME_SLOTS,
  DAY_NAMES,
  timeToMinutes,
  isTimeOverlapping,
  formatDateToString,
  addDays,
  getDayOfWeekFromDate,
  getTodayDateString,
  getDefaultSemester,
  DEFAULT_SEMESTERS,
} from '../utils/dateTime';

import {
  getTodayDateString,
  getDefaultSemester,
  DEFAULT_SEMESTERS,
  isTimeOverlapping,
} from '../utils/dateTime';
import { filterAndSortRooms } from '../utils/roomFilter';
import { computeMatrixGrid, computeDashboardStats } from '../utils/matrixGrid';
import { validateReservationInput, buildConflictSummary } from '../utils/conflictDetector';
import { DEFAULT_BUILDING, DEFAULT_ROOM_CAPACITY, ROOM_TYPES } from '../constants/appConstants';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

function getInitialSelectedDate(): string {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlDate = params.get('date');
      if (urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate)) {
        return urlDate;
      }
      const saved = window.sessionStorage?.getItem('deguan_view_date');
      if (saved && /^\d{4}-\d{2}-\d{2}$/.test(saved)) {
        return saved;
      }
    } catch {
      // ignore
    }
  }
  return getTodayDateString();
}

export function useReservationStore() {
  // Core Domain State
  const [rooms, setRooms] = useState<Room[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>(DEFAULT_SEMESTERS);
  const [regularClasses, setRegularClasses] = useState<RegularClass[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [acknowledgedConflicts, setAcknowledgedConflicts] = useState<AcknowledgedConflict[]>([]);
  const acknowledgedConflictIds = useMemo(
    () => acknowledgedConflicts.map(c => c.id),
    [acknowledgedConflicts]
  );

  // Selected date defaults to URL param / session storage / real today
  const [selectedDate, setSelectedDateState] = useState<string>(getInitialSelectedDate);

  const setSelectedDate = useCallback((date: string) => {
    setSelectedDateState(date);
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage?.setItem('deguan_view_date', date);
        const url = new URL(window.location.href);
        url.searchParams.set('date', date);
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
      } catch {
        // ignore
      }
    }
  }, []);

  // Sync initial date to URL on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage?.setItem('deguan_view_date', selectedDate);
        const url = new URL(window.location.href);
        if (url.searchParams.get('date') !== selectedDate) {
          url.searchParams.set('date', selectedDate);
          window.history.replaceState(null, '', url.pathname + url.search + url.hash);
        }
      } catch {
        // ignore
      }
    }
  }, []);

  // Filter State
  const [filters, setFiltersState] = useState<FilterState>({
    floor: 'all',
    capacity: 'all',
    roomType: 'all',
    searchQuery: '',
  });

  // System Configuration (Customizable Title, Subtitle, Department)
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({
    systemTitle: '강의실 대관 관리 시스템',
    subtitle: '종합 공간 매트릭스',
    department: '건축학과',
    adminContact: '',
  });

  // Server & Network Information
  const [serverInfo, setServerInfo] = useState<ServerInfo | null>(null);

  // UI State
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [isServerConnected, setIsServerConnected] = useState<boolean>(false);
  const [isServerLoading, setIsServerLoading] = useState<boolean>(true);
  const isFetchingRef = useRef<boolean>(false);

  // Initialize and load all data directly from program internal SQLite DB
  const refreshData = useCallback(async () => {
    if (isFetchingRef.current) return;
    isFetchingRef.current = true;
    try {
      setIsServerLoading(true);
      const [data, sInfo] = await Promise.all([
        fetchAllServerData(),
        apiGetServerInfo(),
      ]);
      setIsServerLoading(false);
      if (sInfo) {
        setServerInfo(sInfo);
      }
      if (data) {
        setIsServerConnected(true);
        setRooms(data.rooms || []);
        setReservations(data.reservations || []);
        setRegularClasses(data.regularClasses || []);
        if (data.semesters && data.semesters.length > 0) {
          setSemesters(data.semesters);
        }
        const rawAck = data.acknowledgedConflicts || [];
        const normalizedAck: AcknowledgedConflict[] = rawAck.map((item: any) =>
          typeof item === 'string'
            ? { id: item, acknowledgedAt: new Date().toISOString(), confirmer: '관리자', reason: '' }
            : item
        );
        setAcknowledgedConflicts(normalizedAck);
        if (data.config) {
          setSystemConfig(data.config);
        }
      } else {
        setIsServerConnected(false);
      }
    } catch (err) {
      console.error('[SQLite API] Load error:', err);
      setIsServerLoading(false);
      setIsServerConnected(false);
    } finally {
      isFetchingRef.current = false;
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Toast Notification Helpers
  const showToast = useCallback((type: ToastMessage['type'], title: string, message: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToast({ id, type, title, message });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const updateSystemConfig = useCallback(async (updates: Partial<SystemConfig>) => {
    setSystemConfig(prev => ({ ...prev, ...updates }));
    const updated = await apiUpdateConfig(updates);
    if (updated) {
      setSystemConfig(updated);
      showToast('info', '설정 저장 완료', '대관 시스템 정보가 성공적으로 반영되었습니다.');
      return true;
    }
    return false;
  }, [showToast]);

  // Active semester based on selectedDate
  const activeSemester = useMemo(() => {
    return semesters.find(s => selectedDate >= s.startDate && selectedDate <= s.endDate) || null;
  }, [semesters, selectedDate]);

  const setFilters = useCallback((partial: Partial<FilterState>) => {
    setFiltersState(prev => ({ ...prev, ...partial }));
  }, []);

  // Filtered and Sorted Rooms (via pure roomFilter domain module)
  const filteredRooms = useMemo(() => {
    return filterAndSortRooms(rooms, filters, selectedDate, reservations, regularClasses);
  }, [rooms, filters, selectedDate, reservations, regularClasses]);

  // 2D Matrix Grid (via pure matrixGrid domain module)
  const matrixData = useMemo(() => {
    return computeMatrixGrid(
      selectedDate,
      filteredRooms,
      regularClasses,
      reservations,
      activeSemester,
      acknowledgedConflictIds
    );
  }, [selectedDate, filteredRooms, regularClasses, reservations, activeSemester, acknowledgedConflictIds]);

  // Dashboard Statistics (via pure matrixGrid domain module)
  const stats = useMemo(() => {
    return computeDashboardStats(filteredRooms, matrixData, reservations, selectedDate);
  }, [filteredRooms, matrixData, reservations, selectedDate]);

  // Conflict and Overlap Summary (via pure conflictDetector domain module)
  const conflictSummary = useMemo(() => {
    return buildConflictSummary(
      selectedDate,
      activeSemester,
      semesters,
      regularClasses,
      reservations,
      acknowledgedConflicts
    );
  }, [selectedDate, activeSemester, semesters, regularClasses, reservations, acknowledgedConflicts]);

  // Reset all data via SQLite database API
  const resetToSeedData = useCallback(async () => {
    try {
      setRooms([]);
      setRegularClasses([]);
      setReservations([]);
      setAcknowledgedConflicts([]);
      await apiResetAllData();
      showToast('info', '초기화 완료', '모든 데이터가 안전하게 초기화되었습니다.');
    } catch (e) {
      console.error('[API] Failed to reset data:', e);
      showToast('error', '초기화 실패', '데이터 초기화 중 오류가 발생했습니다.');
    }
  }, [showToast]);

  // Conflict Acknowledgment Actions
  const toggleAcknowledgeConflict = useCallback(
    (conflictId: string, options?: { confirmer?: string; reason?: string; title?: string }) => {
      setAcknowledgedConflicts(prev => {
        const exists = prev.some(c => c.id === conflictId);
        let next: AcknowledgedConflict[];
        if (exists) {
          next = prev.filter(c => c.id !== conflictId);
          apiToggleConflict(conflictId, false, options).catch(() => {});
          showToast('info', '확인 취소', '중복 항목이 미확인 상태로 전환되었습니다.');
        } else {
          const newItem: AcknowledgedConflict = {
            id: conflictId,
            acknowledgedAt: new Date().toISOString(),
            confirmer: options?.confirmer || '관리자',
            reason: options?.reason || '',
          };
          next = [...prev, newItem];
          apiToggleConflict(conflictId, true, options).catch(() => {});
          showToast(
            'success',
            '중복 대관 확인 완료',
            `[${options?.confirmer || '관리자'}] 확인 내역이 저장되고 작업 로그에 기록되었습니다.`
          );
        }
        return next;
      });
    },
    [showToast]
  );

  const acknowledgeAllConflicts = useCallback(
    (conflictIds: string[], options?: { confirmer?: string; reason?: string }) => {
      const now = new Date().toISOString();
      const confirmer = options?.confirmer || '관리자';
      const reason = options?.reason || '';
      setAcknowledgedConflicts(prev => {
        const existingIds = new Set(prev.map(c => c.id));
        const added: AcknowledgedConflict[] = conflictIds
          .filter(id => !existingIds.has(id))
          .map(id => ({
            id,
            acknowledgedAt: now,
            confirmer,
            reason,
          }));
        conflictIds.forEach(id => apiToggleConflict(id, true, { confirmer, reason }).catch(() => {}));
        return [...prev, ...added];
      });
      showToast('success', '일괄 확인 완료', `${conflictIds.length}건의 중복 항목이 확인 처리되었으며 감사 로그에 기록되었습니다.`);
    },
    [showToast]
  );

  // Semester CRUD
  const addSemester = useCallback(
    (sem: Semester): boolean => {
      setSemesters(prev => [...prev.filter(s => s.id !== sem.id), sem]);
      apiSaveSemester(sem).catch(err => {
        console.error('[SQLite API] addSemester error:', err);
        setSemesters(prev => prev.filter(s => s.id !== sem.id));
        showToast('error', '학기 등록 실패', err.message || '학기 등록에 실패하여 롤백되었습니다.');
        refreshData();
      });
      showToast('success', '학기 등록', `[${sem.name}] 학기 운영 일정이 등록되었습니다.`);
      return true;
    },
    [showToast, refreshData]
  );

  const updateSemester = useCallback(
    (id: string, partial: Partial<Semester>): boolean => {
      const previous = semesters.find(s => s.id === id);
      setSemesters(prev =>
        prev.map(s => {
          if (s.id === id) {
            return { ...s, ...partial };
          }
          return s;
        })
      );
      const updated = semesters.find(s => s.id === id);
      if (updated) {
        apiSaveSemester({ ...updated, ...partial }).catch(err => {
          console.error('[SQLite API] updateSemester error:', err);
          if (previous) {
            setSemesters(prev => prev.map(s => (s.id === id ? previous : s)));
          }
          showToast('error', '학기 수정 실패', err.message || '학기 수정에 실패하여 롤백되었습니다.');
          refreshData();
        });
      }
      showToast('success', '학기 수정', '학기 정보가 수정되었습니다.');
      return true;
    },
    [semesters, showToast, refreshData]
  );

  const deleteSemester = useCallback(
    (id: string): boolean => {
      const target = semesters.find(s => s.id === id);
      if (!target) return false;
      setSemesters(prev => prev.filter(s => s.id !== id));
      apiDeleteSemester(id).catch(err => {
        console.error('[SQLite API] deleteSemester error:', err);
        setSemesters(prev => [...prev, target]);
        showToast('error', '학기 삭제 실패', err.message || '학기 삭제에 실패하여 복원되었습니다.');
        refreshData();
      });
      showToast('info', '학기 삭제', '학기 정보가 삭제되었습니다.');
      return true;
    },
    [semesters, showToast, refreshData]
  );

  // Timetable Batch Import
  const importTimetableBatch = useCallback(
    (
      semester: Semester,
      classInputs: RegularClassInput[],
      options: {
        autoCreateRooms?: boolean;
        newRooms?: RoomInput[];
        replaceExisting?: boolean;
      } = {}
    ): { importedClassCount: number; createdRoomCount: number } => {
      // 1. Ensure/Update Semester
      setSemesters(prev => {
        const idx = prev.findIndex(s => s.id === semester.id);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], ...semester };
          return updated;
        }
        return [...prev, semester];
      });

      // 2. Create new rooms if requested
      let createdRoomCount = 0;
      if (options.autoCreateRooms && options.newRooms && options.newRooms.length > 0) {
        setRooms(prev => {
          const existingIds = new Set(prev.map(r => r.id));
          const added: Room[] = [];
          options.newRooms!.forEach(nr => {
            const id = nr.id || nr.name.trim();
            if (!existingIds.has(id)) {
              added.push({
                id,
                name: nr.name.trim(),
                code: nr.code || id,
                building: nr.building || '건축관',
                floor: nr.floor,
                capacity: nr.capacity,
                type: nr.type,
                tags: nr.tags || [`${nr.floor}층`],
              });
              existingIds.add(id);
              createdRoomCount++;
            }
          });
          return [...prev, ...added];
        });
      }

      // 3. Import classes with Intelligent Merge
      const dayMap: Record<string, number> = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 };
      const newClasses: RegularClass[] = classInputs.map((c, i) => ({
        id: `REG_${c.roomId}_${c.day}_${c.startTime.replace(':', '')}_${Date.now()}_${i}`,
        roomId: c.roomId,
        semesterId: semester.id,
        day: c.day,
        dayOfWeek: dayMap[c.day] ?? 1,
        startTime: c.startTime,
        endTime: c.endTime,
        courseName: c.courseName.trim(),
        courseCode: c.courseCode?.trim() || '',
        professor: c.professor.trim(),
        programType: c.programType || '학부',
      }));

      let addedClassesCount = 0;
      let updatedClassesCount = 0;

      if (options.replaceExisting) {
        setRegularClasses(prev => {
          const others = prev.filter(c => c.semesterId !== semester.id);
          return [...others, ...newClasses];
        });
        addedClassesCount = newClasses.length;
      } else {
        setRegularClasses(prev => {
          const next = [...prev];

          for (const inc of newClasses) {
            const existingIdx = next.findIndex(
              ex =>
                ex.semesterId === semester.id &&
                ex.roomId === inc.roomId &&
                ex.day === inc.day &&
                ex.startTime === inc.startTime &&
                ex.endTime === inc.endTime &&
                (ex.courseName.toLowerCase() === inc.courseName.toLowerCase() ||
                  (ex.courseCode && inc.courseCode && ex.courseCode === inc.courseCode))
            );

            if (existingIdx >= 0) {
              const ex = next[existingIdx];
              next[existingIdx] = {
                ...ex,
                professor: inc.professor || ex.professor,
                programType: inc.programType || ex.programType,
                courseCode: inc.courseCode || ex.courseCode,
              };
              updatedClassesCount++;
            } else {
              next.push(inc);
              addedClassesCount++;
            }
          }

          return next;
        });

        addedClassesCount = classInputs.length - updatedClassesCount;
      }

      // Persist to program internal SQLite DB
      apiBatchImportTimetable(semester, classInputs, options).catch(err => {
        console.error('[SQLite API] Failed to persist timetable batch:', err);
      });

      const programLabel = classInputs[0]?.programType ? `[${classInputs[0].programType}] ` : '';
      if (options.replaceExisting) {
        showToast(
          'success',
          '시간표 교체 완료',
          `[${semester.name}] ${programLabel}수업 ${newClasses.length}건으로 교체 등록되었습니다.${
            createdRoomCount > 0 ? ` (신규 호실 ${createdRoomCount}개 자동 추가)` : ''
          }`
        );
      } else {
        showToast(
          'success',
          '시간표 병합 추가 완료',
          `[${semester.name}] ${programLabel}신규 수업 ${addedClassesCount}건이 기존 시간표에 병합 추가되었습니다.${
            updatedClassesCount > 0 ? ` (${updatedClassesCount}건 정보 갱신)` : ''
          }${createdRoomCount > 0 ? ` (신규 호실 ${createdRoomCount}개 자동 추가)` : ''}`
        );
      }

      return { importedClassCount: addedClassesCount, createdRoomCount };
    },
    [showToast]
  );

  // Regular Class CRUD
  const addRegularClass = useCallback(
    (input: RegularClassInput): boolean => {
      const dayMap: Record<string, number> = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 };
      const newId = `REG_${input.roomId}_${input.day}_${input.startTime.replace(':', '')}_${Date.now()}`;
      const newClass: RegularClass = {
        id: newId,
        roomId: input.roomId,
        day: input.day,
        dayOfWeek: dayMap[input.day] ?? 1,
        startTime: input.startTime,
        endTime: input.endTime,
        courseName: input.courseName.trim(),
        courseCode: input.courseCode?.trim() || '',
        professor: input.professor.trim(),
        programType: input.programType || '학부',
      };

      setRegularClasses(prev => [...prev, newClass]);
      apiCreateClass(newClass).catch(err => {
        console.error('[SQLite API] addRegularClass error:', err);
        setRegularClasses(prev => prev.filter(cls => cls.id !== newId));
        showToast('error', '시간표 등록 실패', err.message || '시간표 등록에 실패하여 롤백되었습니다.');
        refreshData();
      });
      showToast('success', '시간표 등록', `${input.roomId}호 [${input.courseName}] 정규 수업이 등록되었습니다.`);
      return true;
    },
    [showToast, refreshData]
  );

  const updateRegularClass = useCallback(
    (id: string, input: Partial<RegularClassInput>): boolean => {
      const dayMap: Record<string, number> = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 };
      const previousClass = regularClasses.find(c => c.id === id);
      setRegularClasses(prev =>
        prev.map(cls => {
          if (cls.id !== id) return cls;
          const day = input.day || cls.day;
          const updated: RegularClass = {
            ...cls,
            ...input,
            day,
            dayOfWeek: dayMap[day] ?? cls.dayOfWeek,
            courseName: input.courseName !== undefined ? input.courseName.trim() : cls.courseName,
            courseCode: input.courseCode !== undefined ? input.courseCode.trim() : cls.courseCode,
            professor: input.professor !== undefined ? input.professor.trim() : cls.professor,
            programType: input.programType !== undefined ? input.programType : cls.programType,
          };
          return updated;
        })
      );
      apiUpdateClass(id, input).catch(err => {
        console.error('[SQLite API] updateRegularClass error:', err);
        if (previousClass) {
          setRegularClasses(prev => prev.map(c => (c.id === id ? previousClass : c)));
        }
        showToast('error', '시간표 수정 실패', err.message || '시간표 수정에 실패하여 롤백되었습니다.');
        refreshData();
      });
      showToast('success', '시간표 수정', '정규 수업 정보가 수정되었습니다.');
      return true;
    },
    [regularClasses, showToast, refreshData]
  );

  const deleteRegularClass = useCallback(
    (id: string): boolean => {
      const target = regularClasses.find(cls => cls.id === id);
      if (!target) return false;
      setRegularClasses(prev => prev.filter(cls => cls.id !== id));
      apiDeleteClass(id).catch(err => {
        console.error('[SQLite API] deleteRegularClass error:', err);
        setRegularClasses(prev => [...prev, target]);
        showToast('error', '수업 삭제 실패', err.message || '수업 삭제에 실패하여 복원되었습니다.');
        refreshData();
      });
      showToast('info', '수업 삭제', '정규 수업이 시간표에서 삭제되었습니다.');
      return true;
    },
    [regularClasses, showToast, refreshData]
  );

  const deleteAllRegularClasses = useCallback(async (): Promise<boolean> => {
    const backup = [...regularClasses];
    try {
      setRegularClasses([]);
      await apiDeleteAllClasses();
      showToast('info', '시간표 전체 삭제', '모든 정규 수업 시간표가 성공적으로 삭제되었습니다.');
      return true;
    } catch (err: any) {
      console.error('[SQLite API] deleteAllRegularClasses error:', err);
      setRegularClasses(backup);
      showToast('error', '삭제 실패', err.message || '시간표 전체 삭제 중 오류가 발생했습니다.');
      refreshData();
      return false;
    }
  }, [regularClasses, showToast, refreshData]);

  // Room CRUD
  const addRoom = useCallback(
    (input: RoomInput): Room => {
      const cleanName = input.name.trim();
      const id = input.id?.trim() || cleanName.split('(')[0].trim() || `ROOM_${Date.now()}`;
      const building = input.building?.trim() || DEFAULT_BUILDING;
      const floor = Number(input.floor) || 1;
      const capacity = Number(input.capacity) || DEFAULT_ROOM_CAPACITY;
      const type = input.type?.trim() || ROOM_TYPES.LECTURE;
      const tags =
        input.tags && input.tags.length > 0
          ? input.tags.filter(t => !t.includes('신규'))
          : [`${floor}층`];

      const isStudio = type.includes('설계') || cleanName.includes('설계');
      const isVisible = input.isVisible !== undefined ? input.isVisible : isStudio ? false : true;
      const isBookable = input.isBookable !== undefined ? input.isBookable : isStudio ? false : true;
      const hasProjector = input.hasProjector !== undefined ? input.hasProjector : true;
      const hasTv = input.hasTv !== undefined ? input.hasTv : false;

      const newRoom: Room = {
        id,
        name: cleanName,
        code: input.code?.trim() || `018-${id}`,
        building,
        floor,
        capacity,
        type,
        tags,
        isVisible,
        isBookable,
        hasProjector,
        hasTv,
      };

      setRooms(prev => {
        const exists = prev.some(r => r.id === id);
        if (exists) {
          return prev.map(r => (r.id === id ? newRoom : r));
        }
        return [...prev, newRoom];
      });

      apiCreateRoom(newRoom).catch(err => {
        console.error('[SQLite API] addRoom error:', err);
        showToast('error', '강의실 등록 실패', err.message || '서버 저장에 실패하여 롤백되었습니다.');
        refreshData();
      });
      showToast('success', '강의실 등록', `[${cleanName}] 호실이 등록되었습니다.`);
      return newRoom;
    },
    [showToast, refreshData]
  );

  const updateRoom = useCallback(
    (id: string, updates: Partial<RoomInput>): boolean => {
      let targetRoomName = id;
      setRooms(prev =>
        prev.map(r => {
          if (r.id !== id) return r;
          targetRoomName = r.name;
          const updatedName = updates.name !== undefined ? updates.name.trim() : r.name;
          const updatedFloor = updates.floor !== undefined ? Number(updates.floor) : r.floor;
          const updatedCapacity = updates.capacity !== undefined ? Number(updates.capacity) : r.capacity;
          const updatedType = updates.type !== undefined ? updates.type.trim() : r.type;
          const updatedBuilding = updates.building !== undefined ? updates.building.trim() : r.building;
          const updatedCode = updates.code !== undefined ? updates.code.trim() : r.code;
          const updatedTags = updates.tags !== undefined ? updates.tags : r.tags;
          const updatedIsVisible = updates.isVisible !== undefined ? updates.isVisible : r.isVisible;
          const updatedIsBookable = updates.isBookable !== undefined ? updates.isBookable : r.isBookable;
          const updatedHasProjector =
            updates.hasProjector !== undefined ? updates.hasProjector : r.hasProjector;
          const updatedHasTv = updates.hasTv !== undefined ? updates.hasTv : r.hasTv;

          return {
            ...r,
            name: updatedName,
            floor: updatedFloor,
            capacity: updatedCapacity,
            type: updatedType,
            building: updatedBuilding,
            code: updatedCode,
            tags: updatedTags,
            isVisible: updatedIsVisible,
            isBookable: updatedIsBookable,
            hasProjector: updatedHasProjector,
            hasTv: updatedHasTv,
          };
        })
      );

      apiUpdateRoom(id, updates).catch(err => {
        console.error('[SQLite API] updateRoom error:', err);
        showToast('error', '강의실 저장 오류', err.message || '강의실 정보 저장에 실패하여 롤백되었습니다.');
        refreshData();
      });

      if (updates.name !== undefined || updates.floor !== undefined || updates.capacity !== undefined) {
        showToast('success', '강의실 수정', `[${targetRoomName}] 호실 정보가 수정되었습니다.`);
      } else if (updates.isVisible !== undefined) {
        showToast(
          'info',
          '뷰 설정 변경',
          updates.isVisible ? `[${targetRoomName}] 시간표 뷰에 표시됩니다.` : `[${targetRoomName}] 시간표 뷰에서 숨겨졌습니다.`
        );
      } else if (updates.isBookable !== undefined) {
        showToast(
          'info',
          '대관 설정 변경',
          updates.isBookable ? `[${targetRoomName}] 대관 가능 호실로 설정되었습니다.` : `[${targetRoomName}] 대관 불가 호실로 설정되었습니다.`
        );
      } else if (updates.hasProjector !== undefined || updates.hasTv !== undefined) {
        showToast('info', '장비 설정 변경', `[${targetRoomName}] 구비 장비 정보가 업데이트되었습니다.`);
      }

      return true;
    },
    [showToast, refreshData]
  );

  const deleteRoom = useCallback(
    (id: string): boolean => {
      setRooms(prev => prev.filter(r => r.id !== id));
      setReservations(prev => prev.filter(res => res.roomId !== id));
      setRegularClasses(prev => prev.filter(cls => cls.roomId !== id));
      apiDeleteRoom(id).catch(err => {
        console.error('[SQLite API] deleteRoom error:', err);
        showToast('error', '강의실 삭제 실패', err.message || '서버 삭제에 실패하여 복구되었습니다.');
        refreshData();
      });
      showToast('info', '강의실 삭제', '호실 및 해당 호실의 일정이 삭제되었습니다.');
      return true;
    },
    [showToast, refreshData]
  );

  const ensureRoom = useCallback(
    (roomName: string, floor = 1, capacity = 30, type = '일반강의실'): Room => {
      const clean = roomName.trim();
      const existing = rooms.find(r => r.id === clean || r.name === clean);
      if (existing) return existing;
      return addRoom({ name: clean, floor, capacity, type });
    },
    [rooms, addRoom]
  );

  // Backup & Restore Engine
  const exportBackup = useCallback(() => {
    return {
      version: '1.0',
      timestamp: new Date().toISOString(),
      exportedAt: new Date().toLocaleString('ko-KR'),
      rooms,
      regularClasses,
      reservations,
      semesters,
      acknowledgedConflicts,
      acknowledgedConflictIds,
    };
  }, [rooms, regularClasses, reservations, semesters, acknowledgedConflicts, acknowledgedConflictIds]);

  const importBackup = useCallback(
    (backup: any): boolean => {
      if (
        !backup ||
        !Array.isArray(backup.rooms) ||
        !Array.isArray(backup.reservations) ||
        !Array.isArray(backup.regularClasses)
      ) {
        showToast('error', '복원 실패', '올바른 백업 파일(JSON) 구조가 아닙니다.');
        return false;
      }

      setRooms(backup.rooms);
      setRegularClasses(backup.regularClasses);
      setReservations(backup.reservations);
      if (Array.isArray(backup.semesters) && backup.semesters.length > 0) {
        setSemesters(backup.semesters);
      }
      if (Array.isArray(backup.acknowledgedConflicts)) {
        setAcknowledgedConflicts(backup.acknowledgedConflicts);
      } else if (Array.isArray(backup.acknowledgedConflictIds)) {
        setAcknowledgedConflicts(backup.acknowledgedConflictIds.map((id: string) => ({ id, acknowledgedAt: '', confirmer: '관리자', reason: '' })));
      }

      apiImportBackup(backup)
        .then(() => {
          showToast(
            'success',
            '백업 복원 완료',
            `강의실 ${backup.rooms.length}개, 수업 ${backup.regularClasses.length}개, 대관 ${backup.reservations.length}건이 성공적으로 복원되었습니다.`
          );
          refreshData();
        })
        .catch(err => {
          console.error('[SQLite API] importBackup error:', err);
          showToast('error', '백업 복원 실패', err.message || '백업 데이터 복원 중 오류가 발생했습니다.');
          refreshData();
        });
      return true;
    },
    [showToast, refreshData]
  );

  // Validation Action (delegates to pure validation engine)
  const validateReservation = useCallback(
    (input: NewReservationInput, excludeReservationId?: string): CollisionValidationResult => {
      return validateReservationInput(input, rooms, regularClasses, reservations, semesters, excludeReservationId);
    },
    [rooms, regularClasses, reservations, semesters]
  );

  // Reservation CRUD
  const addReservation = useCallback(
    (input: NewReservationInput): boolean => {
      const validation = validateReservation(input);
      if (!validation.isValid) {
        showToast('error', '대관 신청 불가', validation.error || '대관 조건을 만족하지 못했습니다.');
        return false;
      }

      const newId = `RES_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const newReservation: Reservation = {
        id: newId,
        roomId: input.roomId,
        date: input.date,
        startTime: input.startTime,
        endTime: input.endTime,
        applicant: input.applicant.trim(),
        contact: input.contact?.trim() || '',
        approver: input.approver.trim(),
        purpose: input.purpose.trim(),
        memo: input.memo?.trim() || '',
        category: input.category || '대관',
        createdAt: new Date().toISOString(),
      };

      setReservations(prev => [newReservation, ...prev]);
      apiCreateReservation(newReservation).catch(err => {
        console.error('[SQLite API] addReservation error:', err);
        setReservations(prev => prev.filter(r => r.id !== newId));
        showToast('error', '서버 저장 실패', err.message || '데이터베이스 저장에 실패하여 롤백되었습니다.');
        refreshData();
      });

      const successMsg = validation.hasRegularClassWarning
        ? `${input.roomId}호 (${input.startTime}~${input.endTime}) 정규 수업 위 중복 대관이 승인되었습니다.`
        : `${input.roomId}호 (${input.startTime}~${input.endTime}) 대관이 승인되었습니다.`;

      showToast(validation.hasRegularClassWarning ? 'warning' : 'success', '대관 완료', successMsg);
      return true;
    },
    [validateReservation, showToast, refreshData]
  );

  const cancelReservation = useCallback(
    (reservationId: string, options?: { canceledBy?: string; reason?: string }): boolean => {
      const target = reservations.find(r => r.id === reservationId);
      if (!target) return false;

      setReservations(prev => prev.filter(r => r.id !== reservationId));
      apiDeleteReservation(reservationId, options).catch(err => {
        console.error('[SQLite API] cancelReservation error:', err);
        setReservations(prev => [target, ...prev]);
        showToast('error', '대관 취소 실패', err.message || '서버 삭제에 실패하여 복원되었습니다.');
        refreshData();
      });
      const operatorMsg = options?.canceledBy ? ` (취소 처리: ${options.canceledBy})` : '';
      showToast('info', '대관 취소', `${target.roomId}호 ${target.applicant}님의 대관 건이 취소되었습니다.${operatorMsg}`);
      return true;
    },
    [reservations, showToast, refreshData]
  );

  const updateReservation = useCallback(
    (id: string, input: NewReservationInput): boolean => {
      const validation = validateReservation(input, id);
      if (!validation.isValid) {
        showToast('error', '대관 수정 불가', validation.error || '대관 조건을 만족하지 못했습니다.');
        return false;
      }

      const previousReservation = reservations.find(r => r.id === id);
      setReservations(prev =>
        prev.map(r => {
          if (r.id !== id) return r;
          return {
            ...r,
            roomId: input.roomId,
            date: input.date,
            startTime: input.startTime,
            endTime: input.endTime,
            applicant: input.applicant.trim(),
            contact: input.contact?.trim() || '',
            approver: input.approver.trim(),
            purpose: input.purpose.trim(),
            memo: input.memo?.trim() || '',
            category: input.category || r.category || '대관',
          };
        })
      );

      apiUpdateReservation(id, input).catch(err => {
        console.error('[SQLite API] updateReservation error:', err);
        if (previousReservation) {
          setReservations(prev => prev.map(r => (r.id === id ? previousReservation : r)));
        }
        showToast('error', '대관 수정 실패', err.message || '서버 수정에 실패하여 롤백되었습니다.');
        refreshData();
      });
      showToast('success', '대관 수정 완료', `${input.roomId}호 대관 정보가 수정되었습니다.`);
      return true;
    },
    [validateReservation, showToast, reservations, refreshData]
  );

  const addReservationsBatch = useCallback(
    (inputs: NewReservationInput[]): BatchReservationResult => {
      const results: { date: string; success: boolean; error?: string }[] = [];
      const createdReservations: Reservation[] = [];

      for (const input of inputs) {
        const validation = validateReservation(input);
        if (!validation.isValid) {
          results.push({ date: input.date, success: false, error: validation.error });
          continue;
        }

        // Check collision against other reservations queued in this batch
        const collisionInBatch = createdReservations.find(
          r =>
            r.roomId === input.roomId &&
            r.date === input.date &&
            isTimeOverlapping(input.startTime, input.endTime, r.startTime, r.endTime)
        );
        if (collisionInBatch) {
          results.push({ date: input.date, success: false, error: '동일 시간대 중복 요청' });
          continue;
        }

        const newId = `RES_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        createdReservations.push({
          id: newId,
          roomId: input.roomId,
          date: input.date,
          startTime: input.startTime,
          endTime: input.endTime,
          applicant: input.applicant.trim(),
          contact: input.contact?.trim() || '',
          approver: input.approver.trim(),
          purpose: input.purpose.trim(),
          memo: input.memo?.trim() || '',
          category: input.category || '대관',
          createdAt: new Date().toISOString(),
        });
        results.push({ date: input.date, success: true });
      }

      if (createdReservations.length > 0) {
        setReservations(prev => [...createdReservations, ...prev]);
        apiBatchCreateReservations(createdReservations).catch(err => {
          console.error('[SQLite API] addReservationsBatch error:', err);
          const batchIds = new Set(createdReservations.map(r => r.id));
          setReservations(prev => prev.filter(r => !batchIds.has(r.id)));
          showToast('error', '일괄 대관 실패', err.message || '서버 저장에 실패하여 롤백되었습니다.');
          refreshData();
        });
      }

      const successCount = results.filter(r => r.success).length;
      const failedCount = results.filter(r => !r.success).length;

      if (failedCount === 0) {
        showToast('success', '대관 완료', `총 ${successCount}건의 대관이 모두 등록되었습니다.`);
      } else if (successCount > 0) {
        showToast(
          'warning',
          '일부 대관 완료',
          `총 ${inputs.length}건 중 ${successCount}건 등록 완료, ${failedCount}건 충돌로 제외됨.`
        );
      } else {
        showToast('error', '대관 등록 실패', '선택하신 모든 일정에 충돌이 발생하여 등록되지 않았습니다.');
      }

      return {
        totalCount: inputs.length,
        successCount,
        failedCount,
        results,
      };
    },
    [validateReservation, showToast, refreshData]
  );

  return {
    rooms,
    filteredRooms,
    regularClasses,
    reservations,
    semesters,
    activeSemester,
    selectedDate,
    setSelectedDate,
    filters,
    setFilters,
    matrixData,
    stats,
    conflictSummary,
    acknowledgedConflicts,
    acknowledgedConflictIds,
    toggleAcknowledgeConflict,
    acknowledgeAllConflicts,
    toast,
    showToast,
    dismissToast,
    validateReservation,
    addReservation,
    updateReservation,
    cancelReservation,
    addReservationsBatch,
    resetToSeedData,
    addRegularClass,
    updateRegularClass,
    deleteRegularClass,
    deleteAllRegularClasses,
    addSemester,
    updateSemester,
    deleteSemester,
    importTimetableBatch,
    addRoom,
    updateRoom,
    deleteRoom,
    ensureRoom,
    exportBackup,
    importBackup,
    isServerConnected,
    isServerLoading,
    refreshData,
    systemConfig,
    updateSystemConfig,
    serverInfo,
  };
}
