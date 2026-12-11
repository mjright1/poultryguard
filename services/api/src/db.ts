import { Pool } from 'pg';
import type { ActorSession, RoleId } from './rbacPolicy.js';
import { hashPassword } from './security.js';

export interface StoredUserRecord {
  userId: string;
  fullName: string;
  email: string;
  passwordHash: string;
  status: 'active' | 'pending_approval' | 'suspended' | 'revoked';
  approvedRoleIds: RoleId[];
  requestedRoleId?: RoleId;
  activeRoleId: RoleId;
  organizationId?: string;
  organizationName?: string;
  ownedFarmIds: string[];
  assignedFarmIds: string[];
}

export interface StoredSyncRecord {
  idempotencyKey: string;
  userId: string;
  farmId: string;
  entityType: string;
  entityId: string;
  version: number;
  payload: Record<string, unknown>;
  syncedAt: string;
}

export interface StoredAuditRecord {
  id: string;
  actorUserId: string;
  actorRoleId: string;
  action: string;
  resource: string;
  resourceId?: string;
  decision: 'allow' | 'deny' | 'info';
  detail: string;
  occurredAt: string;
}

export interface StoredConsentRecord {
  id: string;
  farmId: string;
  recipientOrgId: string;
  purpose: string;
  modules: string[];
  status: 'active' | 'revoked' | 'expired';
  expiresAt: string;
}

export interface DatabaseAdapter {
  storageMode: 'postgres' | 'in-memory-dev-fallback';
  pool: Pool | null;
  users: Map<string, StoredUserRecord>;
  farms: Map<string, { id: string; ownerUserId: string; name: string; houseIds: string[]; flockIds: string[] }>;
  consents: StoredConsentRecord[];
  syncRecords: Map<string, StoredSyncRecord>;
  auditLogs: StoredAuditRecord[];
}

export function createDatabaseAdapter(): DatabaseAdapter {
  const connectionString = process.env.DATABASE_URL;
  const pool = connectionString ? new Pool({ connectionString }) : null;

  const users = new Map<string, StoredUserRecord>();
  const defaultPasswordHash = hashPassword(process.env.FLOCKORA_DEV_PASSWORD || 'flockora-dev-only');

  const seed: StoredUserRecord[] = [
    {
      userId: 'user-farmer-joseph',
      fullName: 'Joseph Mukasa',
      email: 'joseph@kawempefarm.demo',
      passwordHash: defaultPasswordHash,
      status: 'active',
      approvedRoleIds: ['farmer', 'farm_manager', 'herbal_team_member'],
      activeRoleId: 'farmer',
      organizationId: 'org-kawempe',
      organizationName: 'Kawempe Farm (Demo)',
      ownedFarmIds: ['farm-kawempe-1'],
      assignedFarmIds: ['farm-kawempe-1'],
    },
    {
      userId: 'user-admin-1',
      fullName: 'FLOCKORA Platform Admin',
      email: 'admin@flockora.demo',
      passwordHash: defaultPasswordHash,
      status: 'active',
      approvedRoleIds: ['platform_super_admin'],
      activeRoleId: 'platform_super_admin',
      organizationId: 'org-flockora-core',
      organizationName: 'FLOCKORA Governance',
      ownedFarmIds: [],
      assignedFarmIds: [],
    },
    {
      userId: 'user-finance-1',
      fullName: 'Green Acre SACCO Officer',
      email: 'credit@greenacre.demo',
      passwordHash: defaultPasswordHash,
      status: 'active',
      approvedRoleIds: ['financial_institution_rep'],
      activeRoleId: 'financial_institution_rep',
      organizationId: 'org-green-acre',
      organizationName: 'Green Acre SACCO (Demo)',
      ownedFarmIds: [],
      assignedFarmIds: [],
    },
  ];
  for (const u of seed) users.set(u.userId, u);

  const farms = new Map([
    [
      'farm-kawempe-1',
      {
        id: 'farm-kawempe-1',
        ownerUserId: 'user-farmer-joseph',
        name: 'Kawempe Farm',
        houseIds: ['house-1', 'house-2', 'house-3'],
        flockIds: ['FLOCK-A1', 'FLOCK-B2', 'FLOCK-C3'],
      },
    ],
    [
      'farm-wakiso-2',
      {
        id: 'farm-wakiso-2',
        ownerUserId: 'user-other-owner',
        name: 'Wakiso Neighbor Farm',
        houseIds: ['house-99'],
        flockIds: ['FLOCK-Z9'],
      },
    ],
  ]);

  return {
    storageMode: pool ? 'postgres' : 'in-memory-dev-fallback',
    pool,
    users,
    farms,
    consents: [
      {
        id: 'consent-1',
        farmId: 'farm-kawempe-1',
        recipientOrgId: 'org-green-acre',
        purpose: 'Agri-Credit biological collateral review',
        modules: ['production_intelligence', 'agri_credit_bcs'],
        status: 'active',
        expiresAt: '2027-01-31T23:59:59Z',
      },
    ],
    syncRecords: new Map(),
    auditLogs: [],
  };
}

export function toActorSession(u: StoredUserRecord): ActorSession {
  return {
    userId: u.userId,
    fullName: u.fullName,
    email: u.email,
    status: u.status,
    approvedRoleIds: u.approvedRoleIds,
    activeRoleId: u.activeRoleId,
    organizationId: u.organizationId,
    organizationName: u.organizationName,
    ownedFarmIds: u.ownedFarmIds,
    assignedFarmIds: u.assignedFarmIds,
    sessionSource: 'backend-jwt',
  };
}
