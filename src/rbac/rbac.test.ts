import { describe, expect, it } from 'vitest';
import {
  ALL_PERMISSION_ACTIONS,
  ROLE_DEFINITIONS,
  authorize,
  canAssignRoles,
  canSwitchRole,
  isSelfAssignableOnRegistration,
} from './matrix';
import { PORTAL_DEFINITIONS, getPortalForRole } from './portals';
import type { ActorSession, RoleId } from './types';

function makeActor(overrides: Partial<ActorSession> = {}): ActorSession {
  return {
    userId: 'user-farmer-1',
    fullName: 'Samuel Wasswa',
    email: 'samuel@kawempefarm.local',
    status: 'active',
    approvedRoleIds: ['farmer'],
    activeRoleId: 'farmer',
    ownedFarmIds: ['farm-kawempe-1'],
    assignedFarmIds: ['farm-kawempe-1'],
    sessionSource: 'local-rbac-demo',
    ...overrides,
  };
}

describe('FLOCKORA RBAC policy engine', () => {
  it('defines all 15 required roles, 10 actions, and 12 portals', () => {
    expect(Object.keys(ROLE_DEFINITIONS)).toHaveLength(15);
    expect(ALL_PERMISSION_ACTIONS).toHaveLength(10);
    expect(Object.keys(PORTAL_DEFINITIONS)).toHaveLength(12);
    for (const roleId of Object.keys(ROLE_DEFINITIONS) as RoleId[]) {
      expect(getPortalForRole(roleId)).toBeDefined();
    }
  });

  it('denies access by default when unauthenticated, pending, suspended, or revoked', () => {
    expect(authorize(null, 'view', 'farm_records').allowed).toBe(false);
    expect(authorize(makeActor({ status: 'pending_approval' }), 'view', 'farm_records').allowed).toBe(false);
    expect(authorize(makeActor({ status: 'suspended' }), 'view', 'farm_records').allowed).toBe(false);
    expect(authorize(makeActor({ status: 'revoked' }), 'view', 'farm_records').allowed).toBe(false);
  });

  it('enforces farm ownership and rejects cross-farm tampering', () => {
    const farmer = makeActor();
    expect(authorize(farmer, 'edit', 'flock_records', { farmId: 'farm-kawempe-1' }).allowed).toBe(true);
    expect(authorize(farmer, 'edit', 'flock_records', { farmId: 'farm-other-99' }).allowed).toBe(false);
  });

  it('prevents self-escalation and unauthorized role switching', () => {
    const farmer = makeActor();
    expect(canAssignRoles(farmer)).toBe(false);
    expect(canSwitchRole(farmer, 'platform_super_admin')).toBe(false);
    expect(isSelfAssignableOnRegistration('platform_super_admin')).toBe(false);
    expect(isSelfAssignableOnRegistration('financial_institution_rep')).toBe(false);
    expect(isSelfAssignableOnRegistration('farmer')).toBe(true);

    // Even if activeRoleId were tampered client-side, authorize rejects unapproved roles
    const tampered = makeActor({ activeRoleId: 'platform_super_admin' });
    expect(authorize(tampered, 'manage', 'rbac_users_roles').allowed).toBe(false);
  });

  it('enforces consent boundaries for financial institutions and vets', () => {
    const bankRep = makeActor({
      userId: 'user-bank-1',
      approvedRoleIds: ['financial_institution_rep'],
      activeRoleId: 'financial_institution_rep',
      organizationId: 'org-sacco-1',
      ownedFarmIds: [],
      assignedFarmIds: [],
    });
    expect(authorize(bankRep, 'view', 'farm_records', { farmId: 'farm-1', hasActiveConsent: false }).allowed).toBe(false);
    expect(authorize(bankRep, 'view', 'farm_records', {
      farmId: 'farm-1',
      hasActiveConsent: true,
      grantedToOrgId: 'org-sacco-1',
    }).allowed).toBe(true);
    expect(authorize(bankRep, 'edit', 'farm_records', { farmId: 'farm-1', hasActiveConsent: true }).allowed).toBe(false);
  });

  it('restricts developer portal access to developer partners and admins', () => {
    const farmer = makeActor();
    const dev = makeActor({
      userId: 'user-dev-1',
      approvedRoleIds: ['developer_partner'],
      activeRoleId: 'developer_partner',
      ownedFarmIds: [],
      assignedFarmIds: [],
    });
    expect(authorize(farmer, 'view', 'developer_integrations').allowed).toBe(false);
    expect(authorize(dev, 'create', 'developer_integrations', { ownerUserId: 'user-dev-1' }).allowed).toBe(true);
    expect(authorize(dev, 'delete', 'developer_integrations', { ownerUserId: 'user-other' }).allowed).toBe(false);
  });
});
