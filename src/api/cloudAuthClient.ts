import type { AccountStatus, RoleId } from '../rbac/types';
import type { CustomRoleRecord, DirectoryUser, PermissionOverrideMap, SecurityAuditEvent } from '../state/AuthProvider';

export const CLOUD_TOKEN_STORAGE_KEY = 'flockora-cloud-token-v1';

export interface CloudStorageStatus {
  checked: boolean;
  reachable: boolean;
  persistent: boolean;
  storageMode: 'postgres' | 'upstash-redis' | 'ephemeral-memory' | 'offline-local';
  userCount?: number;
}

export interface CloudDirectoryResponse {
  ok: boolean;
  persistent?: boolean;
  storageMode?: 'postgres' | 'upstash-redis' | 'ephemeral-memory';
  currentUser?: DirectoryUser;
  users?: DirectoryUser[];
  securityAudit?: SecurityAuditEvent[];
  permissionOverrides?: PermissionOverrideMap;
  customRoles?: CustomRoleRecord[];
  message?: string;
}

export interface CloudAuthActionResponse {
  ok: boolean;
  token?: string;
  user?: DirectoryUser;
  users?: DirectoryUser[];
  demoCode?: string;
  persistent?: boolean;
  storageMode?: 'postgres' | 'upstash-redis' | 'ephemeral-memory';
  message?: string;
}

export function getStoredCloudToken(): string | null {
  try {
    return window.localStorage.getItem(CLOUD_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredCloudToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(CLOUD_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(CLOUD_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors in restricted modes
  }
}

function canUseRelativeApi(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  if (typeof navigator !== 'undefined' && navigator.userAgent.toLowerCase().includes('jsdom')) {
    return Boolean((globalThis as { __FLOCKORA_TEST_CLOUD_FETCH__?: boolean }).__FLOCKORA_TEST_CLOUD_FETCH__);
  }
  return window.location.protocol === 'http:' || window.location.protocol === 'https:';
}

async function callCloudJson<T>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; token?: string | null } = {},
): Promise<{ reachable: boolean; status: number; data?: T }> {
  if (!canUseRelativeApi()) {
    return { reachable: false, status: 0 };
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.token) headers.Authorization = `Bearer ${options.token}`;
    const resp = await fetch(path, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
    const contentType = resp.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      // e.g., local Vite preview/GitHub Pages returning HTML index fallback for /api/*
      return { reachable: false, status: resp.status };
    }
    const data = (await resp.json()) as T;
    return { reachable: true, status: resp.status, data };
  } catch {
    return { reachable: false, status: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchCloudDirectory(token?: string | null) {
  return callCloudJson<CloudDirectoryResponse>('/api/auth?action=directory', {
    method: 'GET',
    token,
  });
}

export async function cloudRegister(input: {
  fullName: string;
  email: string;
  password?: string;
  requestedRoleId: RoleId;
  organizationName?: string;
  country?: string;
  preferredLanguage?: string;
  avatarDataUrl?: string;
}) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=register', {
    method: 'POST',
    body: input,
  });
}

export async function cloudLogin(email: string, password: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=login', {
    method: 'POST',
    body: { email, password },
  });
}

export async function cloudDemoSession(userId: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=demo-session', {
    method: 'POST',
    body: { userId },
  });
}

export async function cloudRecoverRequest(email: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=recover-request', {
    method: 'POST',
    body: { email },
  });
}

export async function cloudRecoverComplete(email: string, code: string, newPassword: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=recover-complete', {
    method: 'POST',
    body: { email, code, newPassword },
  });
}

export async function cloudSwitchRole(roleId: RoleId, token: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=switch-role', {
    method: 'POST',
    body: { roleId },
    token,
  });
}

export async function cloudUpdateProfilePhoto(avatarDataUrl: string | undefined, token: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=profile-photo', {
    method: 'POST',
    body: { avatarDataUrl },
    token,
  });
}

export async function cloudAdminApprove(targetUserId: string, roleId: RoleId, token: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=admin-approve', {
    method: 'POST',
    body: { targetUserId, roleId },
    token,
  });
}

export async function cloudAdminStatus(targetUserId: string, status: AccountStatus, token: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=admin-status', {
    method: 'POST',
    body: { targetUserId, status },
    token,
  });
}

export async function cloudAdminRoles(targetUserId: string, roleIds: RoleId[], token: string) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=admin-roles', {
    method: 'POST',
    body: { targetUserId, roleIds },
    token,
  });
}

export async function cloudAdminScope(
  payload: {
    targetUserId: string;
    organizationId?: string;
    organizationName?: string;
    ownedFarmIds: string[];
    assignedFarmIds: string[];
  },
  token: string,
) {
  return callCloudJson<CloudAuthActionResponse>('/api/auth?action=admin-scope', {
    method: 'POST',
    body: payload,
    token,
  });
}

export async function fetchCloudFarmEnvelope(token: string) {
  return callCloudJson<{
    ok: boolean;
    persistent?: boolean;
    storageMode?: CloudStorageStatus['storageMode'];
    envelope?: { updatedAt: string; updatedByUserId: string; state: unknown } | null;
  }>('/api/farm-state', { method: 'GET', token });
}

export async function pushCloudFarmEnvelope(state: unknown, token: string) {
  return callCloudJson<{ ok: boolean; updatedAt?: string }>('/api/farm-state', {
    method: 'POST',
    body: { state },
    token,
  });
}
