import crypto from 'node:crypto';
import { Pool } from 'pg';

export type CloudRoleId =
  | 'platform_super_admin'
  | 'farmer'
  | 'farm_manager'
  | 'farm_worker'
  | 'veterinary_professional'
  | 'herbal_team_member'
  | 'herbal_reviewer'
  | 'hatchery_operator'
  | 'feed_input_supplier'
  | 'poultry_buyer'
  | 'financial_institution_rep'
  | 'government_officer'
  | 'researcher'
  | 'logistics_provider'
  | 'developer_partner';

export type CloudAccountStatus = 'active' | 'pending_approval' | 'suspended' | 'revoked';

export interface CloudDirectoryUser {
  userId: string;
  fullName: string;
  email: string;
  passwordHash?: string;
  recoveryCodeHash?: string;
  recoveryExpiresAt?: number;
  status: CloudAccountStatus;
  approvedRoleIds: CloudRoleId[];
  requestedRoleId?: CloudRoleId;
  activeRoleId: CloudRoleId;
  organizationId?: string;
  organizationName?: string;
  ownedFarmIds: string[];
  assignedFarmIds: string[];
  avatarDataUrl?: string;
  country?: string;
  preferredLanguage?: string;
  createdAt: string;
}

export interface SanitizedCloudUser {
  userId: string;
  fullName: string;
  email: string;
  status: CloudAccountStatus;
  approvedRoleIds: CloudRoleId[];
  requestedRoleId?: CloudRoleId;
  activeRoleId: CloudRoleId;
  organizationId?: string;
  organizationName?: string;
  ownedFarmIds: string[];
  assignedFarmIds: string[];
  avatarDataUrl?: string;
  country?: string;
  preferredLanguage?: string;
  createdAt: string;
}

export interface CloudAuditEvent {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRoleId: CloudRoleId;
  action: string;
  resource: string;
  decision: 'allow' | 'deny' | 'info';
  detail: string;
  occurredAt: string;
}

export interface CloudCustomRole {
  id: string;
  name: string;
  baseRoleId: CloudRoleId;
  description: string;
  status: 'Active' | 'Waiting' | 'Suspended';
  createdAt: string;
}

export interface CloudRbacSnapshot {
  users: CloudDirectoryUser[];
  securityAudit: CloudAuditEvent[];
  permissionOverrides: Record<string, Record<string, string[]>>;
  customRoles: CloudCustomRole[];
  updatedAt: string;
}

export interface StorageBackendInfo {
  persistent: boolean;
  storageMode: 'postgres' | 'upstash-redis' | 'ephemeral-memory';
}

export const ALL_VALID_ROLES: CloudRoleId[] = [
  'platform_super_admin',
  'farmer',
  'farm_manager',
  'farm_worker',
  'veterinary_professional',
  'herbal_team_member',
  'herbal_reviewer',
  'hatchery_operator',
  'feed_input_supplier',
  'poultry_buyer',
  'financial_institution_rep',
  'government_officer',
  'researcher',
  'logistics_provider',
  'developer_partner',
];

const SEED_CLOUD_USERS: CloudDirectoryUser[] = [
  {
    userId: 'user-farmer-samuel',
    fullName: 'Samuel Wasswa',
    email: 'samuel@kawempefarm.demo',
    status: 'active',
    approvedRoleIds: ['farmer', 'herbal_team_member', 'farm_manager'],
    activeRoleId: 'farmer',
    organizationId: 'org-kawempe',
    organizationName: 'Kawempe Farm (Demo)',
    ownedFarmIds: ['farm-kawempe-1'],
    assignedFarmIds: ['farm-kawempe-1'],
    country: 'UG',
    preferredLanguage: 'en',
    createdAt: '2026-12-01',
  },
  {
    userId: 'user-manager-grace',
    fullName: 'Grace Namukasa',
    email: 'grace@kawempefarm.demo',
    status: 'active',
    approvedRoleIds: ['farm_manager'],
    activeRoleId: 'farm_manager',
    organizationId: 'org-kawempe',
    organizationName: 'Kawempe Farm (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: ['farm-kawempe-1'],
    createdAt: '2026-12-02',
  },
  {
    userId: 'user-worker-peter',
    fullName: 'Peter Ssemakula',
    email: 'peter@kawempefarm.demo',
    status: 'active',
    approvedRoleIds: ['farm_worker'],
    activeRoleId: 'farm_worker',
    organizationId: 'org-kawempe',
    organizationName: 'Kawempe Farm (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: ['farm-kawempe-1'],
    createdAt: '2026-12-02',
  },
  {
    userId: 'user-vet-sarah',
    fullName: 'Dr. Sarah Kigozi',
    email: 'sarah@kampalavet.demo',
    status: 'active',
    approvedRoleIds: ['veterinary_professional'],
    activeRoleId: 'veterinary_professional',
    organizationId: 'org-kampala-vet',
    organizationName: 'Kampala Vet Services (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: ['farm-kawempe-1'],
    createdAt: '2026-12-02',
  },
  {
    userId: 'user-herbal-nakato',
    fullName: 'Nakato Herbal Collective',
    email: 'nakato@herbalteam.demo',
    status: 'active',
    approvedRoleIds: ['herbal_team_member'],
    activeRoleId: 'herbal_team_member',
    organizationId: 'org-herbal-team',
    organizationName: 'Central Uganda Herbal Practitioners',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-03',
  },
  {
    userId: 'user-herbal-lead',
    fullName: 'Prof. Samuel Okello',
    email: 'okello@makerere-herb.demo',
    status: 'active',
    approvedRoleIds: ['herbal_reviewer', 'researcher'],
    activeRoleId: 'herbal_reviewer',
    organizationId: 'org-makerere-lab',
    organizationName: 'Botanical & Vet Research Panel',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-03',
  },
  {
    userId: 'user-hatchery-1',
    fullName: 'Victoria Hatcheries Ltd',
    email: 'ops@victoriahatchery.demo',
    status: 'active',
    approvedRoleIds: ['hatchery_operator'],
    activeRoleId: 'hatchery_operator',
    organizationId: 'org-victoria-hatchery',
    organizationName: 'Victoria Hatcheries Ltd (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-04',
  },
  {
    userId: 'user-supplier-1',
    fullName: 'AgriFeed Uganda Desk',
    email: 'supply@agrifeed.demo',
    status: 'active',
    approvedRoleIds: ['feed_input_supplier'],
    activeRoleId: 'feed_input_supplier',
    organizationId: 'org-agrifeed',
    organizationName: 'AgriFeed Uganda (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-04',
  },
  {
    userId: 'user-buyer-1',
    fullName: 'Nile Fresh Buyers',
    email: 'procurement@nilefresh.demo',
    status: 'active',
    approvedRoleIds: ['poultry_buyer'],
    activeRoleId: 'poultry_buyer',
    organizationId: 'org-nile-fresh',
    organizationName: 'Nile Fresh Buyers (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-04',
  },
  {
    userId: 'user-finance-1',
    fullName: 'Green Acre SACCO Officer',
    email: 'credit@greenacre.demo',
    status: 'active',
    approvedRoleIds: ['financial_institution_rep'],
    activeRoleId: 'financial_institution_rep',
    organizationId: 'org-green-acre',
    organizationName: 'Green Acre SACCO (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-05',
  },
  {
    userId: 'user-gov-1',
    fullName: 'MAAIF District Officer',
    email: 'officer@maaif-desk.demo',
    status: 'active',
    approvedRoleIds: ['government_officer'],
    activeRoleId: 'government_officer',
    organizationId: 'org-maaif',
    organizationName: 'MAAIF District Desk (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-05',
  },
  {
    userId: 'user-researcher-1',
    fullName: 'Dr. Miriam Achieng',
    email: 'achieng@poultryresearch.demo',
    status: 'active',
    approvedRoleIds: ['researcher'],
    activeRoleId: 'researcher',
    organizationId: 'org-research-inst',
    organizationName: 'Livestock Research Institute (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-05',
  },
  {
    userId: 'user-logistics-1',
    fullName: 'Kampala Cold-Chain Fleet',
    email: 'dispatch@coldchain.demo',
    status: 'active',
    approvedRoleIds: ['logistics_provider'],
    activeRoleId: 'logistics_provider',
    organizationId: 'org-coldchain',
    organizationName: 'Kampala Cold-Chain Logistics (Demo)',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-06',
  },
  {
    userId: 'user-dev-1',
    fullName: 'EastAfrica AgriTech Dev',
    email: 'dev@agritech-api.demo',
    status: 'active',
    approvedRoleIds: ['developer_partner'],
    activeRoleId: 'developer_partner',
    organizationId: 'org-agritech-dev',
    organizationName: 'EastAfrica AgriTech Integration',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-06',
  },
  {
    userId: 'user-admin-1',
    fullName: 'FLOCKORA Platform Admin',
    email: 'admin@flockora.demo',
    status: 'active',
    approvedRoleIds: ['platform_super_admin'],
    activeRoleId: 'platform_super_admin',
    organizationId: 'org-flockora-core',
    organizationName: 'FLOCKORA Governance',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-01',
  },
  {
    userId: 'user-pending-1',
    fullName: 'Kasaana Vet Clinic (Applicant)',
    email: 'applicant@kasaanavet.demo',
    status: 'pending_approval',
    approvedRoleIds: [],
    requestedRoleId: 'veterinary_professional',
    activeRoleId: 'veterinary_professional',
    organizationName: 'Kasaana Vet Clinic',
    ownedFarmIds: [],
    assignedFarmIds: [],
    createdAt: '2026-12-10',
  },
];

const RBAC_STORE_KEY = 'flockora:rbac-state:v1';
const JWT_SECRET_KEY = 'flockora:jwt-secret:v1';
export const FARM_STATE_STORE_KEY = 'flockora:farm-state:v1';

interface GlobalMemoryBag {
  __flockoraKv?: Map<string, string>;
  __flockoraPgPool?: Pool;
  __flockoraPgInit?: Promise<void>;
}

const g = globalThis as typeof globalThis & GlobalMemoryBag;
if (!g.__flockoraKv) {
  g.__flockoraKv = new Map<string, string>();
}

function getPostgresUrl(): string | undefined {
  return process.env.POSTGRES_URL || process.env.DATABASE_URL || process.env.POSTGRES_PRISMA_URL || undefined;
}

function getRedisCredentials(): { url: string; token: string } | undefined {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) return { url: url.replace(/\/+$/, ''), token };
  return undefined;
}

export function getStorageBackendInfo(): StorageBackendInfo {
  if (getPostgresUrl()) {
    return { persistent: true, storageMode: 'postgres' };
  }
  if (getRedisCredentials()) {
    return { persistent: true, storageMode: 'upstash-redis' };
  }
  return { persistent: false, storageMode: 'ephemeral-memory' };
}

async function getPgPool(): Promise<Pool | null> {
  const conn = getPostgresUrl();
  if (!conn) return null;
  if (!g.__flockoraPgPool) {
    g.__flockoraPgPool = new Pool({
      connectionString: conn,
      max: 3,
      ssl: conn.includes('localhost') || conn.includes('127.0.0.1') ? false : { rejectUnauthorized: false },
    });
  }
  if (!g.__flockoraPgInit) {
    g.__flockoraPgInit = g.__flockoraPgPool
      .query(
        'CREATE TABLE IF NOT EXISTS flockora_cloud_kv (k TEXT PRIMARY KEY, v JSONB NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())',
      )
      .then(() => undefined);
  }
  await g.__flockoraPgInit;
  return g.__flockoraPgPool;
}

export async function readCloudJson<T>(key: string): Promise<T | null> {
  const pool = await getPgPool();
  if (pool) {
    const res = await pool.query<{ v: T }>('SELECT v FROM flockora_cloud_kv WHERE k = $1 LIMIT 1', [key]);
    return res.rows[0]?.v ?? null;
  }

  const redis = getRedisCredentials();
  if (redis) {
    const resp = await fetch(redis.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['GET', key]),
    });
    if (!resp.ok) {
      throw new Error(`Upstash GET failed with HTTP ${resp.status}`);
    }
    const payload = (await resp.json()) as { result?: string | null };
    if (!payload.result) return null;
    return JSON.parse(payload.result) as T;
  }

  const raw = g.__flockoraKv?.get(key);
  return raw ? (JSON.parse(raw) as T) : null;
}

export async function writeCloudJson<T>(key: string, value: T): Promise<void> {
  const serialized = JSON.stringify(value);
  const pool = await getPgPool();
  if (pool) {
    await pool.query(
      'INSERT INTO flockora_cloud_kv (k, v, updated_at) VALUES ($1, $2::jsonb, NOW()) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = NOW()',
      [key, serialized],
    );
    return;
  }

  const redis = getRedisCredentials();
  if (redis) {
    const resp = await fetch(redis.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${redis.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', key, serialized]),
    });
    if (!resp.ok) {
      throw new Error(`Upstash SET failed with HTTP ${resp.status}`);
    }
    return;
  }

  g.__flockoraKv?.set(key, serialized);
}

export function createInitialRbacSnapshot(): CloudRbacSnapshot {
  return {
    users: structuredClone(SEED_CLOUD_USERS),
    securityAudit: [
      {
        id: 'sec-audit-1',
        actorUserId: 'user-admin-1',
        actorName: 'FLOCKORA Platform Admin',
        actorRoleId: 'platform_super_admin',
        action: 'Cloud RBAC initialized',
        resource: 'rbac_users_roles',
        decision: 'info',
        detail: '15 stakeholder roles initialized in FLOCKORA Cloud Directory.',
        occurredAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      },
    ],
    permissionOverrides: {},
    customRoles: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function loadRbacSnapshot(): Promise<CloudRbacSnapshot> {
  const existing = await readCloudJson<CloudRbacSnapshot>(RBAC_STORE_KEY);
  if (existing && Array.isArray(existing.users)) {
    return existing;
  }
  const initial = createInitialRbacSnapshot();
  await writeCloudJson(RBAC_STORE_KEY, initial);
  return initial;
}

export async function saveRbacSnapshot(snapshot: CloudRbacSnapshot): Promise<void> {
  await writeCloudJson(RBAC_STORE_KEY, {
    ...snapshot,
    updatedAt: new Date().toISOString(),
  });
}

export function sanitizeUser(user: CloudDirectoryUser): SanitizedCloudUser {
  const { passwordHash: _p, recoveryCodeHash: _r, recoveryExpiresAt: _e, ...safe } = user;
  return safe;
}

export function hashPasswordServer(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPasswordServer(password: string, user: CloudDirectoryUser): boolean {
  if (!user.passwordHash) {
    return user.email.toLowerCase().endsWith('.demo') && password === 'flockora-demo';
  }
  if (user.passwordHash.startsWith('scrypt:')) {
    const [, salt, hex] = user.passwordHash.split(':');
    if (!salt || !hex) return false;
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(hex, 'hex');
    if (derived.length !== stored.length) return false;
    return crypto.timingSafeEqual(derived, stored);
  }
  const parts = user.passwordHash.split(':');
  if (parts.length === 2) {
    const [salt, shaHex] = parts;
    const computed = crypto.createHash('sha256').update(`${salt}:${password}`).digest('hex');
    return computed === shaHex;
  }
  return false;
}

export function sha256Hex(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

async function getSigningSecret(): Promise<string> {
  if (process.env.FLOCKORA_JWT_SECRET) {
    return process.env.FLOCKORA_JWT_SECRET;
  }
  const stored = await readCloudJson<{ secret: string }>(JWT_SECRET_KEY);
  if (stored?.secret) return stored.secret;
  const generated = crypto.randomBytes(32).toString('hex');
  await writeCloudJson(JWT_SECRET_KEY, { secret: generated });
  return generated;
}

export interface ServerJwtClaims {
  sub: string;
  email: string;
  activeRoleId: CloudRoleId;
  exp: number;
}

export async function signSessionToken(user: CloudDirectoryUser, ttlSeconds = 3600 * 24 * 7): Promise<string> {
  const secret = await getSigningSecret();
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.userId,
      email: user.email,
      activeRoleId: user.activeRoleId,
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    } satisfies ServerJwtClaims),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  return `${header}.${payload}.${sig}`;
}

export async function verifySessionToken(authHeader?: string): Promise<ServerJwtClaims | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, payload, sig] = parts as [string, string, string];
  const secret = await getSigningSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(`${header}.${payload}`).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as ServerJwtClaims;
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function serverAuditEntry(
  actor: CloudDirectoryUser | null,
  action: string,
  resource: string,
  decision: 'allow' | 'deny' | 'info',
  detail: string,
): CloudAuditEvent {
  return {
    id: `sec-${crypto.randomUUID().slice(0, 8)}`,
    actorUserId: actor?.userId ?? 'anonymous',
    actorName: actor?.fullName ?? 'Unauthenticated visitor',
    actorRoleId: actor?.activeRoleId ?? 'farmer',
    action,
    resource,
    decision,
    detail,
    occurredAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
}
