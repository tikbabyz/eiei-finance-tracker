import type { WorkspaceSnapshot } from '@/lib/db/syncSchema';

export type { WorkspaceSnapshot };

export type CloudSyncStatus = 'local' | 'idle' | 'syncing' | 'synced' | 'error';

export interface AuthStatus {
  cloudEnabled: boolean;
  authRequired: boolean;
  authenticated: boolean;
  authMisconfigured?: boolean;
}

export interface LoginResult {
  ok: boolean;
  status?: number;
  error?: string;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
}

export interface LogoutResult {
  ok: boolean;
  error?: string;
}

export interface SyncPullResult {
  ok: boolean;
  revision: number;
  updatedAt: string | null;
  data: WorkspaceSnapshot | null;
  status?: number;
  error?: string;
}

export interface SyncPushResult {
  ok: boolean;
  revision: number;
  updatedAt: string | null;
  status?: number;
  error?: string;
}

export interface HealthCheckResult {
  status: 'ok' | 'error';
  cloudEnabled: boolean;
  dbOk: boolean;
  latencyMs?: number;
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function getAuthStatus(): Promise<AuthStatus> {
  try {
    const response = await fetch('/api/auth/status', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });

    if (!response.ok) {
      return {
        cloudEnabled: false,
        authRequired: false,
        authenticated: true,
      };
    }

    const payload = await parseJsonSafe<Partial<AuthStatus>>(response);
    return {
      cloudEnabled: Boolean(payload?.cloudEnabled),
      authRequired: Boolean(payload?.authRequired),
      authenticated: payload?.authenticated ?? true,
      ...(payload?.authMisconfigured ? { authMisconfigured: true } : {}),
    };
  } catch {
    return {
      cloudEnabled: false,
      authRequired: false,
      authenticated: true,
    };
  }
}

export async function loginWithPasscode(passcode: string): Promise<LoginResult> {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ passcode }),
    });

    const payload = await parseJsonSafe<{
      ok?: boolean;
      error?: string;
      retryAfterSeconds?: number;
      remainingAttempts?: number;
    }>(response);

    if (response.ok) {
      return { ok: true, status: response.status };
    }

    return {
      ok: false,
      status: response.status,
      error: payload?.error ?? 'ไม่สามารถเข้าสู่ระบบได้ กรุณาลองใหม่อีกครั้ง',
      ...(payload?.retryAfterSeconds !== undefined
        ? { retryAfterSeconds: payload.retryAfterSeconds }
        : {}),
      ...(payload?.remainingAttempts !== undefined
        ? { remainingAttempts: payload.remainingAttempts }
        : {}),
    };
  } catch {
    return {
      ok: false,
      error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบอินเทอร์เน็ต',
    };
  }
}

export async function logout(): Promise<LogoutResult> {
  try {
    const response = await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (!response.ok) {
      return { ok: false, error: 'ไม่สามารถออกจากระบบได้' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้' };
  }
}

export async function pullWorkspace(): Promise<SyncPullResult> {
  try {
    const response = await fetch('/api/sync', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });

    const payload = await parseJsonSafe<{
      revision?: number;
      updatedAt?: string | null;
      data?: WorkspaceSnapshot | null;
      error?: string;
    }>(response);

    if (!response.ok) {
      return {
        ok: false,
        revision: 0,
        updatedAt: null,
        data: null,
        status: response.status,
        error: payload?.error ?? 'ไม่สามารถดึงข้อมูลจาก Cloud ได้',
      };
    }

    return {
      ok: true,
      revision: typeof payload?.revision === 'number' ? payload.revision : 0,
      updatedAt: payload?.updatedAt ?? null,
      data: payload?.data ?? null,
      status: response.status,
    };
  } catch {
    return {
      ok: false,
      revision: 0,
      updatedAt: null,
      data: null,
      error: 'ไม่สามารถเชื่อมต่อฐานข้อมูลคลาวด์ได้ กรุณาตรวจสอบอินเทอร์เน็ต',
    };
  }
}

export async function pushWorkspace(snapshot: WorkspaceSnapshot): Promise<SyncPushResult> {
  try {
    const response = await fetch('/api/sync', {
      method: 'PUT',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot),
    });

    const payload = await parseJsonSafe<{
      revision?: number;
      updatedAt?: string | null;
      error?: string;
    }>(response);

    if (!response.ok) {
      return {
        ok: false,
        revision: 0,
        updatedAt: null,
        status: response.status,
        error: payload?.error ?? 'ไม่สามารถบันทึกข้อมูลขึ้น Cloud ได้',
      };
    }

    return {
      ok: true,
      revision: typeof payload?.revision === 'number' ? payload.revision : 0,
      updatedAt: payload?.updatedAt ?? null,
      status: response.status,
    };
  } catch {
    return {
      ok: false,
      revision: 0,
      updatedAt: null,
      error: 'ไม่สามารถเชื่อมต่อฐานข้อมูลคลาวด์ได้ กรุณาตรวจสอบอินเทอร์เน็ต',
    };
  }
}

export async function checkHealth(): Promise<HealthCheckResult> {
  try {
    const response = await fetch('/api/health', {
      method: 'GET',
      credentials: 'same-origin',
      cache: 'no-store',
    });

    const payload = await parseJsonSafe<Partial<HealthCheckResult>>(response);
    if (!response.ok || !payload) {
      return {
        status: 'error',
        cloudEnabled: false,
        dbOk: false,
      };
    }

    return {
      status: payload.status === 'ok' ? 'ok' : 'error',
      cloudEnabled: Boolean(payload.cloudEnabled),
      dbOk: Boolean(payload.dbOk),
      ...(payload.latencyMs !== undefined ? { latencyMs: payload.latencyMs } : {}),
    };
  } catch {
    return {
      status: 'error',
      cloudEnabled: false,
      dbOk: false,
    };
  }
}

export const CloudSyncService = {
  getAuthStatus,
  loginWithPasscode,
  logout,
  pullWorkspace,
  pushWorkspace,
  checkHealth,
};
