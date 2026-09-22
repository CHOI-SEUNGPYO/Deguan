import { db } from './connection.js';
import { logActivity } from './logs.js';

export function createReservation(input, operator = '관리자', ipAddress = '127.0.0.1') {
  if (!input || !input.roomId || !input.date || !input.startTime || !input.endTime || !input.applicant) {
    throw new Error('대관 신청 필수 항목(호실, 일자, 시작시간, 종료시간, 신청자)이 누락되었습니다.');
  }
  const id = input.id || `RES_${input.roomId}_${input.date}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const finalApprover = input.approver || operator || '관리자';
  const finalCategory = input.category || '대관';
  const stmt = db.prepare(`
    INSERT INTO reservations (id, room_id, date, start_time, end_time, applicant, contact, approver, purpose, category, memo, raw_text, status, created_at, updated_at)
    VALUES (@id, @roomId, @date, @startTime, @endTime, @applicant, @contact, @approver, @purpose, @category, @memo, @rawText, 'approved', @createdAt, @updatedAt)
  `);
  stmt.run({
    id,
    roomId: input.roomId,
    date: input.date,
    startTime: input.startTime,
    endTime: input.endTime,
    applicant: input.applicant,
    contact: input.contact || '',
    approver: finalApprover,
    purpose: input.purpose || '일반 대관',
    category: finalCategory,
    memo: input.memo || '',
    rawText: input.rawText || '',
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // 활동 로그 영구 기록
  logActivity({
    action: 'RESERVATION_CREATE',
    category: finalCategory === '시험' ? '시험' : finalCategory === '수업' ? '수업' : '대관',
    targetId: id,
    targetTitle: `${input.roomId}호 [${input.applicant} - ${input.purpose || '일반 대관'}]`,
    details: {
      roomId: input.roomId,
      date: input.date,
      time: `${input.startTime}~${input.endTime}`,
      applicant: input.applicant,
      contact: input.contact || '',
      purpose: input.purpose || '',
      category: finalCategory,
      approver: finalApprover,
    },
    operator: finalApprover,
    ipAddress,
  });

  return { ...input, id, category: finalCategory };
}

export function updateReservation(id, updates, operator = '관리자', ipAddress = '127.0.0.1') {
  const current = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
  if (!current) return null;

  const finalApprover = updates.approver !== undefined ? updates.approver : (operator || current.approver || '관리자');
  const finalCategory = updates.category !== undefined ? updates.category : (current.category || '대관');
  const merged = {
    roomId: updates.roomId !== undefined ? updates.roomId : current.room_id,
    date: updates.date !== undefined ? updates.date : current.date,
    startTime: updates.startTime !== undefined ? updates.startTime : current.start_time,
    endTime: updates.endTime !== undefined ? updates.endTime : current.end_time,
    applicant: updates.applicant !== undefined ? updates.applicant : current.applicant,
    contact: updates.contact !== undefined ? updates.contact : current.contact,
    approver: finalApprover,
    purpose: updates.purpose !== undefined ? updates.purpose : current.purpose,
    category: finalCategory,
    memo: updates.memo !== undefined ? updates.memo : current.memo,
  };

  const stmt = db.prepare(`
    UPDATE reservations
    SET room_id = @roomId, date = @date, start_time = @startTime, end_time = @endTime,
        applicant = @applicant, contact = @contact, approver = @approver,
        purpose = @purpose, category = @category, memo = @memo, updated_at = @updatedAt
    WHERE id = @id
  `);
  stmt.run({
    id,
    ...merged,
    updatedAt: new Date().toISOString(),
  });

  // 활동 로그 영구 기록
  logActivity({
    action: 'RESERVATION_UPDATE',
    category: finalCategory === '시험' ? '시험' : finalCategory === '수업' ? '수업' : '대관',
    targetId: id,
    targetTitle: `${merged.roomId}호 [${merged.applicant} - ${merged.purpose}]`,
    details: {
      previous: {
        roomId: current.room_id,
        date: current.date,
        time: `${current.start_time}~${current.end_time}`,
        applicant: current.applicant,
        contact: current.contact,
        purpose: current.purpose,
      },
      updated: {
        roomId: merged.roomId,
        date: merged.date,
        time: `${merged.startTime}~${merged.endTime}`,
        applicant: merged.applicant,
        contact: merged.contact,
        purpose: merged.purpose,
      },
    },
    operator: finalApprover,
    ipAddress,
  });

  return { id, ...merged };
}

export function deleteReservation(id, canceledBy = '관리자', reason = '', ipAddress = '127.0.0.1') {
  const current = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id);
  if (!current) return false;

  const info = db.prepare('DELETE FROM reservations WHERE id = ?').run(id);
  if (info.changes > 0) {
    // 삭제된 원본 예약의 모든 세부 정보를 details에 영구 보존하고, 취소 처리자와 사유, IP를 함께 기록!
    logActivity({
      action: 'RESERVATION_DELETE',
      category: current.category === '시험' ? '시험' : current.category === '수업' ? '수업' : '대관',
      targetId: id,
      targetTitle: `${current.room_id}호 [${current.applicant} - ${current.purpose}] 취소`,
      details: {
        canceledReservation: {
          id: current.id,
          roomId: current.room_id,
          date: current.date,
          startTime: current.start_time,
          endTime: current.end_time,
          applicant: current.applicant,
          contact: current.contact,
          approver: current.approver,
          purpose: current.purpose,
          category: current.category || '대관',
          memo: current.memo,
          createdAt: current.created_at,
        },
        canceledBy: canceledBy || '관리자',
        reason: reason || '취소 사유 미입력',
        cancelReason: reason || '취소 사유 미입력',
      },
      operator: canceledBy || '관리자',
      ipAddress,
    });
    return true;
  }
  return false;
}

export function batchCreateReservations(items, operator = '관리자', ipAddress = '127.0.0.1') {
  if (!Array.isArray(items) || items.length === 0) return [];
  const insertStmt = db.prepare(`
    INSERT INTO reservations (id, room_id, date, start_time, end_time, applicant, contact, approver, purpose, category, memo, raw_text, status, created_at, updated_at)
    VALUES (@id, @roomId, @date, @startTime, @endTime, @applicant, @contact, @approver, @purpose, @category, @memo, @rawText, 'approved', @createdAt, @updatedAt)
  `);

  const createdItems = [];
  const runBatch = db.transaction((list) => {
    for (const item of list) {
      if (!item.roomId || !item.date || !item.startTime || !item.endTime) continue;
      const id = item.id || `RES_${item.roomId}_${item.date}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const payload = {
        id,
        roomId: item.roomId,
        date: item.date,
        startTime: item.startTime,
        endTime: item.endTime,
        applicant: item.applicant || '신청자 미상',
        contact: item.contact || '',
        approver: item.approver || operator || '관리자',
        purpose: item.purpose || '일반 대관',
        category: item.category || '대관',
        memo: item.memo || '',
        rawText: item.rawText || '',
        createdAt: item.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      insertStmt.run(payload);
      createdItems.push(payload);
    }
  });

  runBatch(items);

  if (createdItems.length > 0) {
    logActivity({
      action: 'BATCH_RESERVATION_CREATE',
      category: '대관',
      targetTitle: `대관 ${createdItems.length}건 일괄 승인/등록`,
      details: {
        count: createdItems.length,
        items: createdItems.map(i => ({
          id: i.id,
          roomId: i.roomId,
          date: i.date,
          time: `${i.startTime}~${i.endTime}`,
          applicant: i.applicant,
        })),
      },
      operator: operator || '관리자',
      ipAddress,
    });
  }

  return createdItems;
}
