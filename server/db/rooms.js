import { db } from './connection.js';
import { logActivity } from './logs.js';

export function createRoom(room, operator = '관리자', ipAddress = '127.0.0.1') {
  const stmt = db.prepare(`
    INSERT OR REPLACE INTO rooms (id, name, code, building, floor, capacity, type, tags, is_visible, is_bookable, has_projector, has_tv, created_at, updated_at)
    VALUES (@id, @name, @code, @building, @floor, @capacity, @type, @tags, @isVisible, @isBookable, @hasProjector, @hasTv, @createdAt, @updatedAt)
  `);
  stmt.run({
    id: room.id,
    name: room.name,
    code: room.code || room.id,
    building: room.building || '건축관',
    floor: room.floor || 1,
    capacity: room.capacity || 30,
    type: room.type || '일반강의실',
    tags: JSON.stringify(room.tags || []),
    isVisible: room.isVisible !== false ? 1 : 0,
    isBookable: room.isBookable !== false ? 1 : 0,
    hasProjector: room.hasProjector !== false ? 1 : 0,
    hasTv: room.hasTv ? 1 : 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  logActivity({
    action: 'ROOM_CREATE',
    category: '강의실',
    targetId: room.id,
    targetTitle: `${room.name} (${room.type || '일반강의실'}) 등록`,
    details: room,
    operator,
    ipAddress,
  });

  return room;
}

export function updateRoom(id, updates, operator = '관리자', ipAddress = '127.0.0.1') {
  const current = db.prepare('SELECT * FROM rooms WHERE id = ?').get(id);
  if (!current) return null;

  const stmt = db.prepare(`
    UPDATE rooms
    SET name = @name, building = @building, floor = @floor, capacity = @capacity,
        type = @type, tags = @tags, is_visible = @isVisible, is_bookable = @isBookable,
        has_projector = @hasProjector, has_tv = @hasTv, updated_at = @updatedAt
    WHERE id = @id
  `);

  stmt.run({
    id,
    name: updates.name !== undefined ? updates.name : current.name,
    building: updates.building !== undefined ? updates.building : current.building,
    floor: updates.floor !== undefined ? updates.floor : current.floor,
    capacity: updates.capacity !== undefined ? updates.capacity : current.capacity,
    type: updates.type !== undefined ? updates.type : current.type,
    tags: updates.tags !== undefined ? JSON.stringify(updates.tags) : current.tags,
    isVisible: updates.isVisible !== undefined ? (updates.isVisible ? 1 : 0) : current.is_visible,
    isBookable: updates.isBookable !== undefined ? (updates.isBookable ? 1 : 0) : current.is_bookable,
    hasProjector: updates.hasProjector !== undefined ? (updates.hasProjector ? 1 : 0) : current.has_projector,
    hasTv: updates.hasTv !== undefined ? (updates.hasTv ? 1 : 0) : current.has_tv,
    updatedAt: new Date().toISOString(),
  });

  logActivity({
    action: 'ROOM_UPDATE',
    category: '강의실',
    targetId: id,
    targetTitle: `${updates.name || current.name} 호실 정보 수정`,
    details: { previous: current, updates },
    operator,
    ipAddress,
  });

  return db.prepare('SELECT * FROM rooms WHERE id = ?').get(id);
}

export function deleteRoom(id, operator = '관리자', ipAddress = '127.0.0.1') {
  const current = db.prepare('SELECT * FROM rooms WHERE id = ?').get(id);
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM reservations WHERE room_id = ?').run(id);
    db.prepare('DELETE FROM regular_classes WHERE room_id = ?').run(id);
    return db.prepare('DELETE FROM rooms WHERE id = ?').run(id);
  });
  const info = tx();
  if (info.changes > 0) {
    logActivity({
      action: 'ROOM_DELETE',
      category: '강의실',
      targetId: id,
      targetTitle: `${current ? current.name : id} 호실 및 연관 데이터 삭제`,
      details: { deletedRoom: current },
      operator,
      ipAddress,
    });
  }
  return info.changes > 0;
}
