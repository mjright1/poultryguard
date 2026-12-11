import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import crypto from 'node:crypto';
import {
  VALID_ROLES,
  canSwitchRole,
  type ActorSession,
  type PermissionAction,
  type ResourceDomain,
  type RoleId,
} from './rbacPolicy.js';
import { createDatabaseAdapter, toActorSession, type DatabaseAdapter } from './db.js';
import { evaluateServerPermission, hashPassword, signJwt, verifyJwt, verifyPassword } from './security.js';

interface AuthenticatedRequest extends Request {
  actor?: ActorSession | null;
}

export function createApiApp(db: DatabaseAdapter = createDatabaseAdapter()) {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  const writeAudit = (
    actor: ActorSession | null | undefined,
    action: string,
    resource: string,
    decision: 'allow' | 'deny' | 'info',
    detail: string,
    resourceId?: string,
  ) => {
    const entry = {
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      actorUserId: actor?.userId ?? 'anonymous',
      actorRoleId: actor?.activeRoleId ?? 'guest',
      action,
      resource,
      resourceId,
      decision,
      detail,
      occurredAt: new Date().toISOString(),
    };
    db.auditLogs.unshift(entry);
    if (db.pool) {
      void db.pool
        .query(
          'INSERT INTO audit_logs (actor_user_id, actor_role_id, action, resource, resource_id, decision, detail) VALUES ($1,$2,$3,$4,$5,$6,$7)',
          [null, actor?.activeRoleId ?? null, action, resource, resourceId ?? null, decision, detail],
        )
        .catch(() => undefined);
    }
  };

  // JWT extraction middleware (never trusts client-supplied role headers)
  app.use((req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      req.actor = null;
      next();
      return;
    }
    const claims = verifyJwt(header.slice(7));
    if (!claims) {
      req.actor = null;
      next();
      return;
    }
    const user = db.users.get(claims.sub);
    req.actor = user ? { ...toActorSession(user), activeRoleId: claims.activeRoleId } : null;
    next();
  });

  const requirePermission = (
    action: PermissionAction,
    resource: ResourceDomain,
    scopeResolver?: (req: AuthenticatedRequest) => {
      farmId?: string;
      organizationId?: string;
      ownerUserId?: string;
      hasActiveConsent?: boolean;
      grantedToOrgId?: string;
    },
  ) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      const scope = scopeResolver ? scopeResolver(req) : undefined;
      const result = evaluateServerPermission(req.actor ?? null, action, resource, scope);
      if (!result.allowed) {
        writeAudit(req.actor, 'API access denied', resource, 'deny', `${req.method} ${req.path} — ${result.reason}`, scope?.farmId);
        res.status(req.actor ? 403 : 401).json({ error: 'Forbidden', reason: result.reason });
        return;
      }
      next();
    };
  };

  app.get('/api/v1/health', async (_req, res) => {
    let postgresConnected = false;
    if (db.pool) {
      try {
        await db.pool.query('SELECT 1');
        postgresConnected = true;
      } catch {
        postgresConnected = false;
      }
    }
    res.json({
      service: 'flockora-api',
      status: 'ok',
      storageMode: db.storageMode,
      postgresConnected,
      huaweiAdapters: {
        iam: process.env.HUAWEI_IAM_ENDPOINT ? 'configured' : 'local-policy-fallback',
        gaussdb: db.pool ? 'configured' : 'in-memory-dev-fallback',
        lts: process.env.HUAWEI_LTS_ENDPOINT ? 'configured' : 'local-audit-log',
        bcs: process.env.HUAWEI_BCS_ENDPOINT ? 'configured' : 'local-sha256-fallback',
      },
    });
  });

  app.post('/api/v1/auth/register', (req, res) => {
    const { fullName, email, password, requestedRoleId, organizationName } = req.body as {
      fullName?: string;
      email?: string;
      password?: string;
      requestedRoleId?: RoleId;
      organizationName?: string;
    };
    if (!fullName?.trim() || !email?.includes('@') || !password || password.length < 8 || !requestedRoleId) {
      res.status(400).json({ error: 'Valid fullName, email, password (8+ chars), and requestedRoleId required.' });
      return;
    }
    if (requestedRoleId === 'platform_super_admin' || !VALID_ROLES.includes(requestedRoleId)) {
      writeAudit(null, 'Self-escalation blocked', 'rbac_users_roles', 'deny', `Blocked register role=${requestedRoleId} email=${email}`);
      res.status(403).json({ error: 'Cannot self-assign privileged or unknown role.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    for (const u of db.users.values()) {
      if (u.email === normalizedEmail) {
        res.status(409).json({ error: 'Email already registered.' });
        return;
      }
    }
    const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
    db.users.set(userId, {
      userId,
      fullName: fullName.trim(),
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      status: 'pending_approval',
      approvedRoleIds: [],
      requestedRoleId,
      activeRoleId: requestedRoleId,
      organizationName: organizationName?.trim(),
      ownedFarmIds: [],
      assignedFarmIds: [],
    });
    writeAudit(null, 'Registration submitted', 'rbac_users_roles', 'info', `${normalizedEmail} pending admin approval for ${requestedRoleId}`, userId);
    res.status(201).json({ userId, status: 'pending_approval' });
  });

  app.post('/api/v1/auth/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    const normalized = email?.trim().toLowerCase() ?? '';
    const user = Array.from(db.users.values()).find((u) => u.email === normalized);
    if (!user || !password || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }
    if (user.status !== 'active') {
      writeAudit(toActorSession(user), 'Blocked login for inactive account', 'auth', 'deny', `status=${user.status}`);
      res.status(403).json({ error: `Account status is ${user.status}.` });
      return;
    }
    const token = signJwt({
      sub: user.userId,
      email: user.email,
      fullName: user.fullName,
      activeRoleId: user.activeRoleId,
      approvedRoleIds: user.approvedRoleIds,
      organizationId: user.organizationId,
      ownedFarmIds: user.ownedFarmIds,
      assignedFarmIds: user.assignedFarmIds,
    });
    writeAudit(toActorSession(user), 'User login', 'auth', 'allow', `Logged in as ${user.activeRoleId}`);
    res.json({ accessToken: token, actor: toActorSession(user) });
  });

  app.post('/api/v1/auth/switch-role', (req: AuthenticatedRequest, res) => {
    const actor = req.actor;
    if (!actor) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const { roleId } = req.body as { roleId?: RoleId };
    if (!roleId || !canSwitchRole(actor, roleId)) {
      writeAudit(actor, 'Unauthorized role switch blocked', 'rbac_users_roles', 'deny', `Attempted switch to ${roleId}`);
      res.status(403).json({ error: 'Role is not approved for your account.' });
      return;
    }
    const user = db.users.get(actor.userId);
    if (user) user.activeRoleId = roleId;
    const token = signJwt({
      sub: actor.userId,
      email: actor.email,
      fullName: actor.fullName,
      activeRoleId: roleId,
      approvedRoleIds: actor.approvedRoleIds,
      organizationId: actor.organizationId,
      ownedFarmIds: actor.ownedFarmIds,
      assignedFarmIds: actor.assignedFarmIds,
    });
    writeAudit(actor, 'Role switched', 'auth', 'allow', `Switched to ${roleId}`);
    res.json({ accessToken: token, activeRoleId: roleId });
  });

  // Anti-IDOR farm endpoint: checks farm ownership, assignment, OR active consent
  app.get(
    '/api/v1/farms/:farmId',
    requirePermission('view', 'farm_records', (req) => {
      const farmId = String(req.params.farmId);
      const actor = req.actor;
      const activeConsent = actor?.organizationId
        ? db.consents.find((c) => c.farmId === farmId && c.recipientOrgId === actor.organizationId && c.status === 'active')
        : undefined;
      return {
        farmId,
        hasActiveConsent: Boolean(activeConsent),
        grantedToOrgId: activeConsent?.recipientOrgId,
      };
    }),
    (req: AuthenticatedRequest, res) => {
      const farmId = String(req.params.farmId);
      const farm = db.farms.get(farmId);
      if (!farm) {
        res.status(404).json({ error: 'Farm not found.' });
        return;
      }
      if (req.actor?.activeRoleId === 'financial_institution_rep' || req.actor?.activeRoleId === 'veterinary_professional') {
        writeAudit(req.actor, 'Third-party farm view', 'farm_records', 'allow', `Viewed consented farm ${farmId}`, farmId);
      }
      res.json({ farm });
    },
  );

  // Offline Sync Push with idempotency keys and version conflict detection
  app.post('/api/v1/sync/push', (req: AuthenticatedRequest, res) => {
    const actor = req.actor;
    if (!actor) {
      res.status(401).json({ error: 'Authentication required for sync.' });
      return;
    }
    const { mutations } = req.body as {
      mutations?: Array<{
        idempotencyKey: string;
        farmId: string;
        entityType: string;
        entityId: string;
        baseVersion: number;
        payload: Record<string, unknown>;
      }>;
    };
    if (!Array.isArray(mutations)) {
      res.status(400).json({ error: 'mutations array required.' });
      return;
    }

    const applied: string[] = [];
    const duplicates: string[] = [];
    const conflicts: Array<{ idempotencyKey: string; entityId: string; reason: string }> = [];

    for (const m of mutations) {
      const auth = evaluateServerPermission(actor, 'create', 'sync_queue', { farmId: m.farmId });
      if (!auth.allowed) {
        writeAudit(actor, 'Sync mutation blocked (Anti-IDOR)', 'sync_queue', 'deny', `${m.entityType}:${m.entityId} on ${m.farmId}`);
        conflicts.push({ idempotencyKey: m.idempotencyKey, entityId: m.entityId, reason: auth.reason });
        continue;
      }
      if (db.syncRecords.has(m.idempotencyKey)) {
        duplicates.push(m.idempotencyKey);
        continue;
      }
      const existingEntity = Array.from(db.syncRecords.values()).find(
        (r) => r.farmId === m.farmId && r.entityType === m.entityType && r.entityId === m.entityId,
      );
      if (existingEntity && existingEntity.version !== m.baseVersion) {
        conflicts.push({
          idempotencyKey: m.idempotencyKey,
          entityId: m.entityId,
          reason: `Version conflict (server v${existingEntity.version} vs client base v${m.baseVersion})`,
        });
        continue;
      }
      db.syncRecords.set(m.idempotencyKey, {
        idempotencyKey: m.idempotencyKey,
        userId: actor.userId,
        farmId: m.farmId,
        entityType: m.entityType,
        entityId: m.entityId,
        version: (existingEntity?.version ?? 0) + 1,
        payload: m.payload,
        syncedAt: new Date().toISOString(),
      });
      applied.push(m.idempotencyKey);
    }

    writeAudit(actor, 'Sync push processed', 'sync_queue', 'info', `applied=${applied.length}, duplicates=${duplicates.length}, conflicts=${conflicts.length}`);
    res.json({ applied, duplicates, conflicts, serverTime: new Date().toISOString() });
  });

  app.get('/api/v1/audit', requirePermission('view', 'audit_logs'), (_req, res) => {
    res.json({ logs: db.auditLogs });
  });

  return app;
}
