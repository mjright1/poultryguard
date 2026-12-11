import http from 'node:http';
import { describe, expect, it } from 'vitest';
import { createApiApp } from './app.js';
import { createDatabaseAdapter } from './db.js';

async function requestJson(server: http.Server, method: string, path: string, body?: unknown, token?: string) {
  const addr = server.address() as { port: number };
  const res = await fetch(`http://127.0.0.1:${addr.port}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

describe('FLOCKORA Backend API RBAC, Anti-IDOR, and Sync', () => {
  it('enforces JWT auth, blocks cross-farm IDOR, blocks self-escalation, and handles idempotent sync', async () => {
    const db = createDatabaseAdapter();
    const app = createApiApp(db);
    const server = app.listen(0);

    try {
      // 1. Unauthenticated request blocked (401)
      const unauth = await requestJson(server, 'GET', '/api/v1/farms/farm-kawempe-1');
      expect(unauth.status).toBe(401);

      // 2. Self-escalation on register blocked (403)
      const esc = await requestJson(server, 'POST', '/api/v1/auth/register', {
        fullName: 'Attacker',
        email: 'attacker@demo.org',
        password: 'password123',
        requestedRoleId: 'platform_super_admin',
      });
      expect(esc.status).toBe(403);

      // 3. Farmer login succeeds
      const login = await requestJson(server, 'POST', '/api/v1/auth/login', {
        email: 'joseph@kawempefarm.demo',
        password: 'flockora-dev-only',
      });
      expect(login.status).toBe(200);
      const token = String(login.json.accessToken);

      // 4. Own farm allowed, neighbor farm blocked (Anti-IDOR 403)
      const ownFarm = await requestJson(server, 'GET', '/api/v1/farms/farm-kawempe-1', undefined, token);
      expect(ownFarm.status).toBe(200);

      const otherFarm = await requestJson(server, 'GET', '/api/v1/farms/farm-wakiso-2', undefined, token);
      expect(otherFarm.status).toBe(403);

      // 5. Idempotent sync push applies once, deduplicates second retry
      const mutation = {
        idempotencyKey: 'idem-egg-001',
        farmId: 'farm-kawempe-1',
        entityType: 'egg_batch',
        entityId: 'EG-SYNC-1',
        baseVersion: 0,
        payload: { count: 90 },
      };
      const sync1 = await requestJson(server, 'POST', '/api/v1/sync/push', { mutations: [mutation] }, token);
      expect(sync1.status).toBe(200);
      expect(sync1.json.applied).toEqual(['idem-egg-001']);

      const sync2 = await requestJson(server, 'POST', '/api/v1/sync/push', { mutations: [mutation] }, token);
      expect(sync2.json.duplicates).toEqual(['idem-egg-001']);
      expect(sync2.json.applied).toEqual([]);
    } finally {
      server.close();
    }
  });
});
