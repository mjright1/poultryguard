export type RoleId =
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

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'publish'
  | 'export'
  | 'share'
  | 'manage'
  | 'revoke';

export type ResourceDomain =
  | 'farm_records'
  | 'poultry_houses'
  | 'flock_records'
  | 'egg_ledger'
  | 'vision_sessions'
  | 'health_records'
  | 'local_voice'
  | 'herbal_knowledge'
  | 'herbal_research'
  | 'marketplace'
  | 'consent_sharing'
  | 'partner_directory'
  | 'hatchery_ops'
  | 'supplier_ops'
  | 'buyer_ops'
  | 'financial_portal'
  | 'government_portal'
  | 'logistics_deliveries'
  | 'developer_integrations'
  | 'production_intelligence'
  | 'sync_queue'
  | 'rbac_users_roles'
  | 'audit_logs'
  | 'system_config';

export type ScopeRule = 'platform' | 'own_farm' | 'assigned_farm' | 'own_org' | 'consented_only' | 'own_user';
export type AccountStatus = 'active' | 'pending_approval' | 'suspended' | 'revoked';

export interface ActorSession {
  userId: string;
  fullName: string;
  email: string;
  status: AccountStatus;
  approvedRoleIds: RoleId[];
  activeRoleId: RoleId;
  organizationId?: string;
  organizationName?: string;
  ownedFarmIds: string[];
  assignedFarmIds: string[];
  sessionSource: 'local-rbac-demo' | 'backend-jwt';
}

export interface AuthorizationContext {
  farmId?: string;
  farmOwnerId?: string;
  organizationId?: string;
  ownerUserId?: string;
  hasActiveConsent?: boolean;
  grantedToOrgId?: string;
}

export interface PermissionGrant {
  resource: ResourceDomain;
  actions: PermissionAction[];
  scope: ScopeRule;
}

export const VALID_ROLES: RoleId[] = [
  'platform_super_admin', 'farmer', 'farm_manager', 'farm_worker',
  'veterinary_professional', 'herbal_team_member', 'herbal_reviewer',
  'hatchery_operator', 'feed_input_supplier', 'poultry_buyer',
  'financial_institution_rep', 'government_officer', 'researcher',
  'logistics_provider', 'developer_partner',
];

const MATRIX: Record<RoleId, PermissionGrant[]> = {
  platform_super_admin: [
    { resource: 'rbac_users_roles', actions: ['view', 'create', 'edit', 'delete', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'audit_logs', actions: ['view', 'export', 'manage'], scope: 'platform' },
    { resource: 'farm_records', actions: ['view', 'manage'], scope: 'platform' },
    { resource: 'partner_directory', actions: ['view', 'create', 'edit', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'developer_integrations', actions: ['view', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'herbal_knowledge', actions: ['view', 'approve', 'manage', 'revoke'], scope: 'platform' },
  ],
  farmer: [
    { resource: 'farm_records', actions: ['view', 'create', 'edit', 'delete', 'export', 'share'], scope: 'own_farm' },
    { resource: 'flock_records', actions: ['view', 'create', 'edit', 'delete', 'export'], scope: 'own_farm' },
    { resource: 'egg_ledger', actions: ['view', 'create', 'edit', 'approve', 'export'], scope: 'own_farm' },
    { resource: 'sync_queue', actions: ['view', 'create', 'edit', 'manage'], scope: 'own_farm' },
    { resource: 'consent_sharing', actions: ['view', 'create', 'approve', 'revoke'], scope: 'own_farm' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_farm' },
  ],
  farm_manager: [
    { resource: 'farm_records', actions: ['view', 'create', 'edit', 'export'], scope: 'assigned_farm' },
    { resource: 'sync_queue', actions: ['view', 'create', 'edit'], scope: 'assigned_farm' },
  ],
  farm_worker: [
    { resource: 'farm_records', actions: ['view'], scope: 'assigned_farm' },
    { resource: 'sync_queue', actions: ['view', 'create'], scope: 'assigned_farm' },
  ],
  veterinary_professional: [
    { resource: 'health_records', actions: ['view', 'create', 'edit', 'approve', 'export'], scope: 'consented_only' },
    { resource: 'farm_records', actions: ['view'], scope: 'consented_only' },
  ],
  herbal_team_member: [
    { resource: 'herbal_knowledge', actions: ['view', 'create', 'edit'], scope: 'own_user' },
  ],
  herbal_reviewer: [
    { resource: 'herbal_knowledge', actions: ['view', 'create', 'edit', 'approve', 'publish', 'revoke'], scope: 'platform' },
  ],
  hatchery_operator: [{ resource: 'hatchery_ops', actions: ['view', 'create', 'edit', 'manage'], scope: 'own_org' }],
  feed_input_supplier: [{ resource: 'supplier_ops', actions: ['view', 'create', 'edit', 'manage'], scope: 'own_org' }],
  poultry_buyer: [{ resource: 'buyer_ops', actions: ['view', 'create', 'edit'], scope: 'own_org' }],
  financial_institution_rep: [
    { resource: 'financial_portal', actions: ['view', 'create', 'export'], scope: 'consented_only' },
    { resource: 'farm_records', actions: ['view', 'export'], scope: 'consented_only' },
  ],
  government_officer: [{ resource: 'government_portal', actions: ['view', 'export'], scope: 'consented_only' }],
  researcher: [{ resource: 'herbal_research', actions: ['view', 'create', 'edit', 'export'], scope: 'own_org' }],
  logistics_provider: [{ resource: 'logistics_deliveries', actions: ['view', 'edit', 'approve'], scope: 'own_org' }],
  developer_partner: [{ resource: 'developer_integrations', actions: ['view', 'create', 'edit', 'delete', 'manage', 'revoke'], scope: 'own_user' }],
};

function satisfiesScope(actor: ActorSession, scope: ScopeRule, context?: AuthorizationContext): boolean {
  if (scope === 'platform') return true;
  if (!context) return true;
  switch (scope) {
    case 'own_user':
      return !context.ownerUserId || context.ownerUserId === actor.userId;
    case 'own_org':
      return Boolean(actor.organizationId && (!context.organizationId || context.organizationId === actor.organizationId));
    case 'own_farm':
      if (context.farmOwnerId && context.farmOwnerId === actor.userId) return true;
      if (context.farmId) return actor.ownedFarmIds.includes(context.farmId);
      return actor.ownedFarmIds.length > 0;
    case 'assigned_farm':
      if (context.farmId) {
        return actor.assignedFarmIds.includes(context.farmId) || actor.ownedFarmIds.includes(context.farmId);
      }
      return actor.assignedFarmIds.length > 0 || actor.ownedFarmIds.length > 0;
    case 'consented_only':
      if (context.hasActiveConsent === false) return false;
      if (context.grantedToOrgId && actor.organizationId) {
        return context.grantedToOrgId === actor.organizationId && Boolean(context.hasActiveConsent);
      }
      return context.hasActiveConsent === true;
  }
}

export function authorize(
  actor: ActorSession | null | undefined,
  action: PermissionAction,
  resource: ResourceDomain,
  context?: AuthorizationContext,
): { allowed: boolean; reason: string } {
  if (!actor) return { allowed: false, reason: 'Authentication required (deny by default).' };
  if (actor.status !== 'active') return { allowed: false, reason: `Account status "${actor.status}" is not authorized.` };
  if (!actor.approvedRoleIds.includes(actor.activeRoleId)) return { allowed: false, reason: 'Active role not in approved roles.' };

  const grants = MATRIX[actor.activeRoleId] ?? [];
  const matching = grants.find((g) => g.resource === resource && g.actions.includes(action));
  if (!matching) return { allowed: false, reason: `Role "${actor.activeRoleId}" lacks "${action}" on "${resource}".` };
  if (!satisfiesScope(actor, matching.scope, context)) {
    return { allowed: false, reason: `Anti-IDOR / scope check "${matching.scope}" failed for "${resource}".` };
  }
  return { allowed: true, reason: 'Authorized' };
}

export function canSwitchRole(actor: ActorSession, targetRoleId: RoleId): boolean {
  return actor.status === 'active' && actor.approvedRoleIds.includes(targetRoleId);
}
