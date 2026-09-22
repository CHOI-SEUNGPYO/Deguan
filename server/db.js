/**
 * Database Module Facade (Clean Architecture Re-export Barrel)
 * Provides unified access to modularized database operations while maintaining full backward compatibility.
 */

// 1. Connection & Schema
export { db, dataDir, dbPath } from './db/connection.js';
import { db } from './db/connection.js';
import './db/schema.js';

// 2. Mappers
export {
  mapRoomRow,
  mapReservationRow,
  mapClassRow,
  mapSemesterRow,
} from './db/mappers.js';

// 3. Semesters
export {
  getDefaultSemesterInfo,
  saveSemester,
  deleteSemester,
} from './db/semesters.js';

// 4. Activity & Audit Logs
export {
  logActivity,
  getActivityLogs,
} from './db/logs.js';

// 5. Reservations
export {
  createReservation,
  updateReservation,
  deleteReservation,
  batchCreateReservations,
} from './db/reservations.js';

// 6. Rooms
export {
  createRoom,
  updateRoom,
  deleteRoom,
} from './db/rooms.js';

// 7. Regular Classes & Timetable
export {
  createRegularClass,
  updateRegularClass,
  deleteRegularClass,
  deleteAllRegularClasses,
  batchImportTimetable,
} from './db/classes.js';

// 8. Authentication & Security
export {
  initAuth,
  isSetupCompleted,
  isDefaultPassword,
  verifyPassword,
  validateSessionToken,
  revokeSessionToken,
  changePassword,
  setAdminPasswordDirect,
} from './db/auth.js';

// 9. System Configuration, Conflicts & Backup
export {
  getSystemConfig,
  updateSystemConfig,
  getAllData,
  toggleConflict,
  importFullBackup,
  resetAllData,
} from './db/config.js';

export default db;
