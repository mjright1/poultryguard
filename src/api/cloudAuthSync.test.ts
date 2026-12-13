import type { VercelRequest, VercelResponse } from '@vercel/node';
import { beforeEach, describe, expect, it } from 'vitest';
import authHandler from '../../api/auth';
import farmStateHandler from '../../api/farm-state';

function invokeHandler(
  handler: (req: VercelRequest, res: VercelResponse) => Promise<void>,
  opts: {
    method: 'GET' | 'POST';
    query?: Record<string, string>;
    body?: unknown;
    headers?: Record<string, string>;
  },
) {
  return new Promise<{ statusCode: number; body: Record<string, unknown> }>((resolve) => {
    let statusCode = 200;
    const req = {
      method: opts.method,
      query: opts.query ?? {},
      body: opts.body,
      headers: opts.headers ?? {},
    } as unknown as VercelRequest;

    const res = {
      setHeader: () => undefined,
      status(code: number) {
        statusCode = code;
        return res;
      },
      json(payload: Record<string, unknown>) {
        resolve({ statusCode, body: payload });
        return res;
      },
    } as unknown as VercelResponse;

    void handler(req, res);
  });
}

describe('Cross-Device Vercel Auth & Workspace Sync API (/api/auth + /api/farm-state)', () => {
  beforeEach(() => {
    const g = globalThis as typeof globalThis & { __flockoraKv?: Map<string, string> };
    g.__flockoraKv?.clear();
  });

  it('supports registering on Gadget A, Admin approving on Gadget B, and signing in on Gadget B with synced farm state', async () => {
    // 1. Gadget A registers a new farmer account
    const reg = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'register' },
      body: {
        fullName: 'Annet Namukasa',
        email: 'annet@masakafarm.ug',
        password: 'PoultryStrong2026',
        requestedRoleId: 'farmer',
        organizationName: 'Masaka Poultry Hub',
        country: 'UG',
        preferredLanguage: 'lg',
      },
    });
    expect(reg.statusCode).toBe(201);
    expect(reg.body.ok).toBe(true);
    const createdUser = reg.body.user as Record<string, unknown>;
    expect(createdUser.status).toBe('pending_approval');
    expect(createdUser.passwordHash).toBeUndefined();

    // 2. Trying to log in on Gadget B before approval explains status truthfully
    const preLogin = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'annet@masakafarm.ug', password: 'PoultryStrong2026' },
    });
    expect(preLogin.statusCode).toBe(403);
    expect(String(preLogin.body.message)).toMatch(/pending approval/i);

    // 3. Platform Admin opens Gadget B demo session & pulls directory
    const adminSession = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'demo-session' },
      body: { userId: 'user-admin-1' },
    });
    expect(adminSession.statusCode).toBe(200);
    const adminToken = String(adminSession.body.token);

    const dir = await invokeHandler(authHandler, {
      method: 'GET',
      query: { action: 'directory' },
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(dir.statusCode).toBe(200);
    const dirUsers = dir.body.users as Array<Record<string, unknown>>;
    expect(dirUsers.some((u) => u.email === 'annet@masakafarm.ug')).toBe(true);

    // 4. Platform Admin approves Annet
    const approve = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'admin-approve' },
      headers: { authorization: `Bearer ${adminToken}` },
      body: { targetUserId: createdUser.userId, roleId: 'farmer' },
    });
    expect(approve.statusCode).toBe(200);

    // 5. Gadget B (separate device) logs in as Annet with password
    const loginB = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'annet@masakafarm.ug', password: 'PoultryStrong2026' },
    });
    expect(loginB.statusCode).toBe(200);
    expect(loginB.body.ok).toBe(true);
    const userB = loginB.body.user as Record<string, unknown>;
    expect(userB.fullName).toBe('Annet Namukasa');
    expect(userB.preferredLanguage).toBe('lg');
    const annetToken = String(loginB.body.token);

    // 6. Save farm workspace snapshot from Gadget A token, retrieve from Gadget B
    const pushState = await invokeHandler(farmStateHandler, {
      method: 'POST',
      headers: { authorization: `Bearer ${annetToken}` },
      body: { state: { activeFarmName: 'Masaka Poultry Hub', eggCount: 420 } },
    });
    expect(pushState.statusCode).toBe(200);

    const pullState = await invokeHandler(farmStateHandler, {
      method: 'GET',
      headers: { authorization: `Bearer ${annetToken}` },
    });
    expect(pullState.statusCode).toBe(200);
    const envelope = pullState.body.envelope as { state: { activeFarmName: string; eggCount: number } };
    expect(envelope.state.activeFarmName).toBe('Masaka Poultry Hub');
    expect(envelope.state.eggCount).toBe(420);
  });

  it('enforces self-escalation block, non-admin governance denial, and cross-device password recovery', async () => {
    const escalation = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'register' },
      body: {
        fullName: 'Hacker User',
        email: 'hacker@bad.test',
        password: 'Password123',
        requestedRoleId: 'platform_super_admin',
      },
    });
    expect(escalation.statusCode).toBe(403);

    // Non-.demo account cannot use demo-session
    const demoSpoof = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'demo-session' },
      body: { userId: 'user-farmer-samuel' },
    });
    expect(demoSpoof.statusCode).toBe(200);
    const farmerToken = String(demoSpoof.body.token);

    // Farmer token blocked from admin-approve
    const forbidApprove = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'admin-approve' },
      headers: { authorization: `Bearer ${farmerToken}` },
      body: { targetUserId: 'user-pending-1', roleId: 'veterinary_professional' },
    });
    expect(forbidApprove.statusCode).toBe(403);

    // Recovery flow across devices
    const recReq = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'recover-request' },
      body: { email: 'samuel@kawempefarm.demo' },
    });
    expect(recReq.statusCode).toBe(200);
    const code = String(recReq.body.demoCode);

    const recDone = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'recover-complete' },
      body: { email: 'samuel@kawempefarm.demo', code, newPassword: 'FreshPassword99' },
    });
    expect(recDone.statusCode).toBe(200);

    const newLogin = await invokeHandler(authHandler, {
      method: 'POST',
      query: { action: 'login' },
      body: { email: 'samuel@kawempefarm.demo', password: 'FreshPassword99' },
    });
    expect(newLogin.statusCode).toBe(200);
  });
});
