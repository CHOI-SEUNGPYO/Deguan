import { Room, Reservation, RegularClass, Semester, RoomInput, NewReservationInput, SystemConfig, ServerInfo, ActivityLog } from '../types/reservation';

const API_BASE = typeof window !== 'undefined' && window.location.port === '5173' ? 'http://localhost:3000' : '';

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  count?: number;
}

// -------------------------------------------------------------
// Admin Session Token (Persists across refresh & restarts via localStorage)
// -------------------------------------------------------------
let inMemoryAuthToken: string | null = null;

export function getAuthToken(): string | null {
  if (inMemoryAuthToken) return inMemoryAuthToken;
  try {
    if (typeof window !== 'undefined') {
      const local = window.localStorage?.getItem('deguan_admin_token');
      if (local) {
        inMemoryAuthToken = local;
        return local;
      }
      const session = window.sessionStorage?.getItem('deguan_admin_token');
      if (session) {
        inMemoryAuthToken = session;
        return session;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function setAuthToken(token: string) {
  inMemoryAuthToken = token;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem('deguan_admin_token', token);
      window.sessionStorage?.setItem('deguan_admin_token', token);
    }
  } catch {
    // Ignore
  }
}

export function clearAuthToken() {
  inMemoryAuthToken = null;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.removeItem('deguan_admin_token');
      window.sessionStorage?.removeItem('deguan_admin_token');
    }
  } catch {
    // Ignore
  }
}

type AuthListener = (authenticated: boolean) => void;
const authListeners: Set<AuthListener> = new Set();

export function onAuthChange(listener: AuthListener): () => void {
  authListeners.add(listener);
  return () => {
    authListeners.delete(listener);
  };
}

function notifyAuthChange(authenticated: boolean) {
  authListeners.forEach(fn => fn(authenticated));
}

/**
 * Authenticated Fetch wrapper: automatically injects x-auth-token and reacts to 401 Unauthorized
 */
async function authFetch(input: string, init?: RequestInit): Promise<Response> {
  const token = getAuthToken();
  const headers = new Headers(init?.headers);
  if (token) {
    headers.set('x-auth-token', token);
  }

  const res = await fetch(input, { ...init, headers });
  if (res.status === 401) {
    clearAuthToken();
    notifyAuthChange(false);
  }
  return res;
}

// -------------------------------------------------------------
// Auth API Endpoints
// -------------------------------------------------------------
export async function apiLogin(
  password: string
): Promise<{ success: boolean; error?: string; isDefaultPassword?: boolean; isSetupCompleted?: boolean; requiresSetup?: boolean }> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json();
    if (res.ok && data.success && data.token) {
      setAuthToken(data.token);
      notifyAuthChange(true);
      return { success: true, isDefaultPassword: data.isDefaultPassword, isSetupCompleted: data.isSetupCompleted, requiresSetup: data.requiresSetup };
    }
    return { success: false, error: data.error || '비밀번호가 일치하지 않습니다.', requiresSetup: data.requiresSetup };
  } catch (err: any) {
    return { success: false, error: err.message || '인증 서버와 통신할 수 없습니다.' };
  }
}

export async function apiCheckAuth(): Promise<{ authenticated: boolean; isDefaultPassword?: boolean; isSetupCompleted?: boolean; requiresSetup?: boolean }> {
  const token = getAuthToken();

  try {
    const headers: Record<string, string> = {};
    if (token) {
      headers['x-auth-token'] = token;
    }
    const res = await fetch(`${API_BASE}/api/auth/status`, { headers });
    if (!res.ok) {
      if (token) clearAuthToken();
      return { authenticated: false, isDefaultPassword: false, isSetupCompleted: true, requiresSetup: false };
    }
    const data = await res.json();
    if (data.authenticated) {
      return {
        authenticated: true,
        isDefaultPassword: data.isDefaultPassword,
        isSetupCompleted: data.isSetupCompleted,
        requiresSetup: data.requiresSetup,
      };
    } else {
      if (token) clearAuthToken();
      return {
        authenticated: false,
        isDefaultPassword: data.isDefaultPassword,
        isSetupCompleted: data.isSetupCompleted,
        requiresSetup: data.requiresSetup,
      };
    }
  } catch {
    return { authenticated: false, isSetupCompleted: true };
  }
}

export async function apiLogout(): Promise<void> {
  const token = getAuthToken();
  if (token) {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        headers: { 'x-auth-token': token },
      });
    } catch {
      // ignore
    }
  }
  clearAuthToken();
  notifyAuthChange(false);
}

export async function apiChangePassword(
  oldPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string; isDefaultPassword?: boolean }> {
  const token = getAuthToken();
  try {
    const res = await fetch(`${API_BASE}/api/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'x-auth-token': token } : {}),
      },
      body: JSON.stringify({ oldPassword, newPassword }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      if (data.token) {
        setAuthToken(data.token);
        notifyAuthChange(true);
      }
      return { success: true, isDefaultPassword: data.isDefaultPassword };
    }
    return { success: false, error: data.error || '비밀번호 변경에 실패했습니다.' };
  } catch (err: any) {
    return { success: false, error: err.message || '서버 통신 오류' };
  }
}

export async function apiSetupInitialPassword(
  newPassword: string
): Promise<{ success: boolean; error?: string; isDefaultPassword?: boolean }> {
  const token = getAuthToken();
  try {
    const res = await fetch(`${API_BASE}/api/auth/setup-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { 'x-auth-token': token } : {}),
      },
      body: JSON.stringify({ newPassword }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      if (data.token) {
        setAuthToken(data.token);
        notifyAuthChange(true);
      }
      return { success: true, isDefaultPassword: data.isDefaultPassword };
    }
    return { success: false, error: data.error || '비밀번호 설정에 실패했습니다.' };
  } catch (err: any) {
    return { success: false, error: err.message || '서버 통신 오류' };
  }
}

// -------------------------------------------------------------
// Health Check
// -------------------------------------------------------------
export async function checkServerHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/health`, { method: 'GET', headers: { 'Content-Type': 'application/json' } });
    return res.ok;
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// Data APIs
// -------------------------------------------------------------
export async function fetchAllServerData(): Promise<{
  rooms: Room[];
  reservations: Reservation[];
  regularClasses: RegularClass[];
  semesters: Semester[];
  acknowledgedConflicts: string[];
  config?: SystemConfig;
} | null> {
  try {
    const res = await authFetch(`${API_BASE}/api/all`);
    if (!res.ok) return null;
    const json: ApiResponse = await res.json();
    if (json.success && json.data) {
      return json.data;
    }
    return null;
  } catch (err) {
    return null;
  }
}

async function handleResponseOrThrow<T = boolean>(res: Response, defaultData?: T): Promise<T> {
  if (!res.ok) {
    let errMsg = `요청 실패 (HTTP ${res.status})`;
    try {
      const json = await res.json();
      if (json && json.error) errMsg = json.error;
    } catch {}
    throw new Error(errMsg);
  }
  if (defaultData !== undefined) {
    try {
      const json = await res.json();
      return (json && json.data) ? json.data : defaultData;
    } catch {
      return defaultData;
    }
  }
  return (true as unknown) as T;
}

export async function apiCreateReservation(resData: Reservation): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/reservations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(resData),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiUpdateReservation(id: string, updates: Partial<NewReservationInput>): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/reservations/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiDeleteReservation(
  id: string,
  options?: { canceledBy?: string; reason?: string }
): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/reservations/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options || {}),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiBatchCreateReservations(reservations: Reservation[]): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/reservations/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reservations }),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiCreateRoom(room: Room): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(room),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiUpdateRoom(id: string, updates: Partial<RoomInput>): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/rooms/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiDeleteRoom(id: string): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/rooms/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleResponseOrThrow(res, true);
}

export async function apiToggleConflict(
  id: string,
  acknowledge: boolean,
  options?: { confirmer?: string; reason?: string; title?: string }
): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/conflicts/toggle`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, acknowledge, ...(options || {}) }),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiImportBackup(backupData: any): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/backup/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(backupData),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiCreateClass(classInput: any): Promise<RegularClass | null> {
  const res = await authFetch(`${API_BASE}/api/classes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(classInput),
  });
  return handleResponseOrThrow(res, null);
}

export async function apiUpdateClass(id: string, updates: any): Promise<RegularClass | null> {
  const res = await authFetch(`${API_BASE}/api/classes/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  return handleResponseOrThrow(res, null);
}

export async function apiDeleteClass(id: string): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/classes/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleResponseOrThrow(res, true);
}

export async function apiDeleteAllClasses(): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/classes`, {
    method: 'DELETE',
  });
  return handleResponseOrThrow(res, true);
}

export async function apiBatchImportTimetable(
  semester: Semester,
  classInputs: any[],
  options: {
    autoCreateRooms?: boolean;
    newRooms?: RoomInput[];
    replaceExisting?: boolean;
  } = {}
): Promise<{ addedCount: number; updatedCount: number; createdRoomCount: number } | null> {
  const res = await authFetch(`${API_BASE}/api/timetable/batch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ semester, classInputs, options }),
  });
  return handleResponseOrThrow(res, null);
}

export async function apiSaveSemester(semester: Semester): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/semesters`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(semester),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiDeleteSemester(id: string): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/semesters/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  return handleResponseOrThrow(res, true);
}

export async function apiResetAllData(): Promise<boolean> {
  const res = await authFetch(`${API_BASE}/api/reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return handleResponseOrThrow(res, true);
}

export async function apiGetConfig(): Promise<SystemConfig | null> {
  try {
    const res = await authFetch(`${API_BASE}/api/config`);
    if (!res.ok) return null;
    const json: ApiResponse<SystemConfig> = await res.json();
    return json.success && json.data ? json.data : null;
  } catch {
    return null;
  }
}

export async function apiUpdateConfig(updates: Partial<SystemConfig>): Promise<SystemConfig | null> {
  try {
    const res = await authFetch(`${API_BASE}/api/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.success && json.data ? json.data : null;
  } catch {
    return null;
  }
}

export async function apiGetServerInfo(): Promise<ServerInfo | null> {
  try {
    const res = await fetch(`${API_BASE}/api/server-info`);
    if (!res.ok) return null;
    const json = await res.json();
    return json.success ? json : null;
  } catch {
    return null;
  }
}

// -------------------------------------------------------------
// Activity / Audit Logs API
// -------------------------------------------------------------
export async function apiGetActivityLogs(params?: {
  category?: string;
  search?: string;
  limit?: number;
  offset?: number;
}): Promise<ActivityLog[]> {
  try {
    const query = new URLSearchParams();
    if (params?.category) query.set('category', params.category);
    if (params?.search) query.set('search', params.search);
    if (params?.limit) query.set('limit', String(params.limit));
    if (params?.offset) query.set('offset', String(params.offset));

    const qs = query.toString() ? `?${query.toString()}` : '';
    const res = await authFetch(`${API_BASE}/api/logs${qs}`);
    if (!res.ok) return [];
    const json = await res.json();
    return (json && json.data) ? json.data : [];
  } catch (err) {
    console.error('Failed to fetch activity logs:', err);
    return [];
  }
}

