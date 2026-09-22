import { db } from './connection.js';
import { logActivity } from './logs.js';
import { getDefaultSemesterInfo } from './semesters.js';
import { mapClassRow } from './mappers.js';

const dayMap = { '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6, '일': 0 };

export function createRegularClass(c, operator = '관리자', ipAddress = '127.0.0.1') {
  const id = c.id || `REG_${c.roomId}_${c.day}_${c.startTime.replace(':', '')}_${Date.now()}`;
  const stmt = db.prepare(`
    INSERT INTO regular_classes (id, room_id, semester_id, day, day_of_week, start_time, end_time, course_name, course_code, professor, program_type, raw_text, created_at)
    VALUES (@id, @roomId, @semesterId, @day, @dayOfWeek, @startTime, @endTime, @courseName, @courseCode, @professor, @programType, @rawText, @createdAt)
  `);
  stmt.run({
    id,
    roomId: c.roomId,
    semesterId: c.semesterId || getDefaultSemesterInfo().id,
    day: c.day,
    dayOfWeek: c.dayOfWeek ?? (dayMap[c.day] ?? 1),
    startTime: c.startTime,
    endTime: c.endTime,
    courseName: c.courseName,
    courseCode: c.courseCode || '',
    professor: c.professor,
    programType: c.programType || '학부',
    rawText: c.rawText || '',
    createdAt: new Date().toISOString(),
  });

  logActivity({
    action: 'CLASS_CREATE',
    category: '시간표',
    targetId: id,
    targetTitle: `${c.roomId}호 [${c.courseName} (${c.day} ${c.startTime}~${c.endTime})] 수업 등록`,
    details: c,
    operator,
    ipAddress,
  });

  return mapClassRow(db.prepare('SELECT * FROM regular_classes WHERE id = ?').get(id));
}

export function updateRegularClass(id, updates, operator = '관리자', ipAddress = '127.0.0.1') {
  const current = db.prepare('SELECT * FROM regular_classes WHERE id = ?').get(id);
  if (!current) return null;
  const day = updates.day !== undefined ? updates.day : current.day;
  const dayOfWeek = updates.dayOfWeek !== undefined ? updates.dayOfWeek : (dayMap[day] ?? current.day_of_week);

  const merged = {
    roomId: updates.roomId !== undefined ? updates.roomId : current.room_id,
    semesterId: updates.semesterId !== undefined ? updates.semesterId : current.semester_id,
    day,
    dayOfWeek,
    startTime: updates.startTime !== undefined ? updates.startTime : current.start_time,
    endTime: updates.endTime !== undefined ? updates.endTime : current.end_time,
    courseName: updates.courseName !== undefined ? updates.courseName : current.course_name,
    courseCode: updates.courseCode !== undefined ? updates.courseCode : current.course_code,
    professor: updates.professor !== undefined ? updates.professor : current.professor,
    programType: updates.programType !== undefined ? updates.programType : (current.program_type || '학부'),
  };

  const stmt = db.prepare(`
    UPDATE regular_classes
    SET room_id = @roomId, semester_id = @semesterId, day = @day, day_of_week = @dayOfWeek,
        start_time = @startTime, end_time = @endTime, course_name = @courseName,
        course_code = @courseCode, professor = @professor, program_type = @programType
    WHERE id = @id
  `);
  stmt.run({ id, ...merged });

  logActivity({
    action: 'CLASS_UPDATE',
    category: '시간표',
    targetId: id,
    targetTitle: `${merged.roomId}호 [${merged.courseName}] 수업 정보 수정`,
    details: { previous: current, updates },
    operator,
    ipAddress,
  });

  return mapClassRow(db.prepare('SELECT * FROM regular_classes WHERE id = ?').get(id));
}

export function deleteRegularClass(id, operator = '관리자', ipAddress = '127.0.0.1') {
  const current = db.prepare('SELECT * FROM regular_classes WHERE id = ?').get(id);
  const info = db.prepare('DELETE FROM regular_classes WHERE id = ?').run(id);
  if (info.changes > 0) {
    logActivity({
      action: 'CLASS_DELETE',
      category: '시간표',
      targetId: id,
      targetTitle: `${current ? current.room_id : ''}호 [${current ? current.course_name : ''}] 수업 삭제`,
      details: { deletedClass: current },
      operator,
      ipAddress,
    });
  }
  return info.changes > 0;
}

export function deleteAllRegularClasses(operator = '관리자', ipAddress = '127.0.0.1') {
  const count = db.prepare('SELECT count(*) as count FROM regular_classes').get().count;
  const info = db.prepare('DELETE FROM regular_classes').run();
  if (info.changes > 0) {
    logActivity({
      action: 'CLASS_DELETE_ALL',
      category: '시간표',
      targetTitle: `정규 수업 전체 삭제 (${count}건 삭제됨)`,
      details: { deletedCount: count },
      operator,
      ipAddress,
    });
  }
  return info.changes;
}

export function batchImportTimetable(semester, classInputs, options = {}, operator = '관리자', ipAddress = '127.0.0.1') {
  const tx = db.transaction(() => {
    // 1. Ensure/Update Semester
    const insSem = db.prepare(`
      INSERT INTO semesters (id, name, start_date, end_date, description, is_active, created_at)
      VALUES (@id, @name, @startDate, @endDate, @description, 1, @createdAt)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        start_date = excluded.start_date,
        end_date = excluded.end_date,
        description = excluded.description
    `);
    insSem.run({
      id: semester.id,
      name: semester.name,
      startDate: semester.startDate,
      endDate: semester.endDate,
      description: semester.description || `${semester.name} 정규 수업 시간표`,
      createdAt: new Date().toISOString(),
    });

    // 2. Auto-create new rooms if requested
    let createdRoomCount = 0;
    if (options.autoCreateRooms && Array.isArray(options.newRooms)) {
      const existingRooms = db.prepare('SELECT id FROM rooms').all();
      const existingIds = new Set(existingRooms.map(r => r.id));
      const insRoom = db.prepare(`
        INSERT OR IGNORE INTO rooms (id, name, code, building, floor, capacity, type, tags, is_visible, is_bookable, has_projector, has_tv, created_at, updated_at)
        VALUES (@id, @name, @code, @building, @floor, @capacity, @type, @tags, 1, 1, 1, 0, @createdAt, @updatedAt)
      `);
      for (const nr of options.newRooms) {
        const id = nr.id || nr.name.trim();
        if (!existingIds.has(id)) {
          insRoom.run({
            id,
            name: nr.name.trim(),
            code: nr.code || id,
            building: nr.building || '건축관',
            floor: nr.floor || 1,
            capacity: nr.capacity || 30,
            type: nr.type || '일반강의실',
            tags: JSON.stringify(nr.tags || [`${nr.floor}층`]),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          existingIds.add(id);
          createdRoomCount++;
        }
      }
    }

    // 3. Process Regular Classes
    let addedCount = 0;
    let updatedCount = 0;

    const insCls = db.prepare(`
      INSERT INTO regular_classes (id, room_id, semester_id, day, day_of_week, start_time, end_time, course_name, course_code, professor, program_type, raw_text, created_at)
      VALUES (@id, @roomId, @semesterId, @day, @dayOfWeek, @startTime, @endTime, @courseName, @courseCode, @professor, @programType, @rawText, @createdAt)
    `);

    if (options.replaceExisting) {
      // Full replace for this semester
      db.prepare('DELETE FROM regular_classes WHERE semester_id = ?').run(semester.id);
      for (let i = 0; i < classInputs.length; i++) {
        const c = classInputs[i];
        const id = `REG_${c.roomId}_${c.day}_${c.startTime.replace(':', '')}_${Date.now()}_${i}`;
        insCls.run({
          id,
          roomId: c.roomId,
          semesterId: semester.id,
          day: c.day,
          dayOfWeek: c.dayOfWeek ?? (dayMap[c.day] ?? 1),
          startTime: c.startTime,
          endTime: c.endTime,
          courseName: c.courseName.trim(),
          courseCode: c.courseCode?.trim() || '',
          professor: c.professor.trim(),
          programType: c.programType || '학부',
          rawText: c.rawText || '',
          createdAt: new Date().toISOString(),
        });
        addedCount++;
      }
    } else {
      // Intelligent Merge & Append (Safe & preserving existing classes)
      const existingClasses = db.prepare('SELECT * FROM regular_classes WHERE semester_id = ?').all(semester.id);
      const updateClsStmt = db.prepare(`
        UPDATE regular_classes
        SET professor = @professor, program_type = @programType, course_code = @courseCode
        WHERE id = @id
      `);

      // Pre-index existing classes by slot key for O(1) matching instead of O(N * M)
      const slotMap = new Map();
      for (const ex of existingClasses) {
        const key = `${ex.room_id}|${ex.day}|${ex.start_time}|${ex.end_time}`;
        if (!slotMap.has(key)) {
          slotMap.set(key, []);
        }
        slotMap.get(key).push(ex);
      }

      for (let i = 0; i < classInputs.length; i++) {
        const inc = classInputs[i];
        const incCourse = inc.courseName.trim().toLowerCase();
        const incCode = inc.courseCode?.trim() || '';

        // Find existing match in specific slot
        const key = `${inc.roomId}|${inc.day}|${inc.startTime}|${inc.endTime}`;
        const slotMatches = slotMap.get(key) || [];
        const match = slotMatches.find(
          ex =>
            ex.course_name.trim().toLowerCase() === incCourse || (incCode && ex.course_code === incCode)
        );

        if (match) {
          // Enrich existing
          updateClsStmt.run({
            id: match.id,
            professor: inc.professor.trim() || match.professor,
            programType: inc.programType || match.program_type || '학부',
            courseCode: incCode || match.course_code,
          });
          updatedCount++;
        } else {
          // Add missing class
          const id = `REG_${inc.roomId}_${inc.day}_${inc.startTime.replace(':', '')}_${Date.now()}_${i}`;
          insCls.run({
            id,
            roomId: inc.roomId,
            semesterId: semester.id,
            day: inc.day,
            dayOfWeek: inc.dayOfWeek ?? (dayMap[inc.day] ?? 1),
            startTime: inc.startTime,
            endTime: inc.endTime,
            courseName: inc.courseName.trim(),
            courseCode: incCode,
            professor: inc.professor.trim(),
            programType: inc.programType || '학부',
            rawText: inc.rawText || '',
            createdAt: new Date().toISOString(),
          });
          addedCount++;
        }
      }
    }

    const result = { addedCount, updatedCount, createdRoomCount };
    logActivity({
      action: 'TIMETABLE_IMPORT',
      category: '시간표',
      targetTitle: `${semester.name} 시간표 일괄 가져오기 (신규 ${addedCount}건, 갱신 ${updatedCount}건, 호실추가 ${createdRoomCount}개)`,
      details: result,
      operator: operator || '관리자',
      ipAddress,
    });
    return result;
  });

  return tx();
}
