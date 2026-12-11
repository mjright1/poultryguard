import type {
  ActorSession,
  AuthorizationContext,
  AuthorizationResult,
  PermissionAction,
  PermissionGrant,
  ResourceDomain,
  RoleDefinition,
  RoleId,
  ScopeRule,
} from './types';

export const ALL_PERMISSION_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'publish',
  'export',
  'share',
  'manage',
  'revoke',
];

export const ROLE_DEFINITIONS: Record<RoleId, RoleDefinition> = {
  platform_super_admin: {
    id: 'platform_super_admin',
    name: 'Platform Super Administrator',
    portalId: 'admin',
    description: 'Platform-wide governance, user/role approvals, organization verification, security settings, and audit inspection.',
    privileged: true,
    defaultScope: 'platform',
  },
  farmer: {
    id: 'farmer',
    name: 'Farmer',
    portalId: 'farmer',
    description: 'Farm owner managing houses, flocks, egg ledger, vision sessions, LocalVoice, marketplace, and data sharing consents.',
    privileged: false,
    defaultScope: 'own_farm',
  },
  farm_manager: {
    id: 'farm_manager',
    name: 'Farm Manager',
    portalId: 'farmer',
    description: 'Operational manager for assigned farms: flocks, houses, egg reconciliation, vision review, and production reports.',
    privileged: false,
    defaultScope: 'assigned_farm',
  },
  farm_worker: {
    id: 'farm_worker',
    name: 'Farm Worker',
    portalId: 'farmer',
    description: 'Field staff recording daily counts, housing observations, egg collections, and offline queue tasks on assigned farms.',
    privileged: false,
    defaultScope: 'assigned_farm',
  },
  veterinary_professional: {
    id: 'veterinary_professional',
    name: 'Veterinary Professional',
    portalId: 'veterinary',
    description: 'Licensed vet managing assigned farmer health records, vaccinations, treatments, recommendations, and herbal safety guidance.',
    privileged: true,
    defaultScope: 'consented_only',
  },
  herbal_team_member: {
    id: 'herbal_team_member',
    name: 'Herbal Team Member',
    portalId: 'herbal_team',
    description: 'Local herb practitioner documenting traditional uses, research evidence, herbal products, and answering farmer questions.',
    privileged: false,
    defaultScope: 'own_user',
  },
  herbal_reviewer: {
    id: 'herbal_reviewer',
    name: 'Herbal Reviewer / Research Lead',
    portalId: 'herbal_team',
    description: 'Botanical and research lead reviewing herbal submissions, evidence quality, safety status, and publication approval.',
    privileged: true,
    defaultScope: 'platform',
  },
  hatchery_operator: {
    id: 'hatchery_operator',
    name: 'Hatchery Operator',
    portalId: 'hatchery',
    description: 'Breeding and hatchery organization managing chick availability, hatchability records, and customer orders.',
    privileged: false,
    defaultScope: 'own_org',
  },
  feed_input_supplier: {
    id: 'feed_input_supplier',
    name: 'Feed and Input Supplier',
    portalId: 'supplier',
    description: 'Input supplier managing product catalogues, stock inventory, orders, and customer requests.',
    privileged: false,
    defaultScope: 'own_org',
  },
  poultry_buyer: {
    id: 'poultry_buyer',
    name: 'Poultry Buyer',
    portalId: 'buyer',
    description: 'Buyer browsing authorized poultry and egg listings, placing purchase requests, and tracking orders.',
    privileged: false,
    defaultScope: 'own_org',
  },
  financial_institution_rep: {
    id: 'financial_institution_rep',
    name: 'Financial Institution Representative',
    portalId: 'financial',
    description: 'Bank or SACCO officer viewing only explicitly farmer-consented production credentials and submitting data requests.',
    privileged: true,
    defaultScope: 'consented_only',
  },
  government_officer: {
    id: 'government_officer',
    name: 'Government or Institutional Officer',
    portalId: 'government',
    description: 'District/ministry officer viewing approved sector reports and authorized aggregate data.',
    privileged: true,
    defaultScope: 'consented_only',
  },
  researcher: {
    id: 'researcher',
    name: 'Researcher',
    portalId: 'research',
    description: 'University or research analyst accessing approved datasets, herbal research projects, and publications.',
    privileged: true,
    defaultScope: 'own_org',
  },
  logistics_provider: {
    id: 'logistics_provider',
    name: 'Logistics Provider',
    portalId: 'logistics',
    description: 'Transport partner managing assigned poultry/egg collection requests and delivery status updates.',
    privileged: false,
    defaultScope: 'own_org',
  },
  developer_partner: {
    id: 'developer_partner',
    name: 'Developer / Integration Partner',
    portalId: 'developer',
    description: 'Integration partner managing registered apps, API documentation, access scopes, and developer logs.',
    privileged: false,
    defaultScope: 'own_user',
  },
};

export const ROLE_PERMISSION_MATRIX: Record<RoleId, PermissionGrant[]> = {
  platform_super_admin: [
    { resource: 'rbac_users_roles', actions: ['view', 'create', 'edit', 'delete', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'system_config', actions: ['view', 'edit', 'manage'], scope: 'platform' },
    { resource: 'audit_logs', actions: ['view', 'export', 'manage'], scope: 'platform' },
    { resource: 'partner_directory', actions: ['view', 'create', 'edit', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'developer_integrations', actions: ['view', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'herbal_knowledge', actions: ['view', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'herbal_research', actions: ['view', 'manage'], scope: 'platform' },
    { resource: 'marketplace', actions: ['view', 'approve', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'consent_sharing', actions: ['view', 'manage', 'revoke'], scope: 'platform' },
    { resource: 'farm_records', actions: ['view', 'manage'], scope: 'platform' },
    { resource: 'local_voice', actions: ['view', 'manage'], scope: 'platform' },
  ],
  farmer: [
    { resource: 'farm_records', actions: ['view', 'create', 'edit', 'delete', 'export', 'share'], scope: 'own_farm' },
    { resource: 'poultry_houses', actions: ['view', 'create', 'edit', 'delete'], scope: 'own_farm' },
    { resource: 'flock_records', actions: ['view', 'create', 'edit', 'delete', 'export'], scope: 'own_farm' },
    { resource: 'egg_ledger', actions: ['view', 'create', 'edit', 'approve', 'export'], scope: 'own_farm' },
    { resource: 'vision_sessions', actions: ['view', 'create', 'edit', 'approve', 'export'], scope: 'own_farm' },
    { resource: 'health_records', actions: ['view', 'create', 'share'], scope: 'own_farm' },
    { resource: 'production_intelligence', actions: ['view', 'create', 'export'], scope: 'own_farm' },
    { resource: 'local_voice', actions: ['view', 'create', 'export'], scope: 'own_user' },
    { resource: 'herbal_knowledge', actions: ['view'], scope: 'platform' },
    { resource: 'marketplace', actions: ['view', 'create', 'edit'], scope: 'own_farm' },
    { resource: 'consent_sharing', actions: ['view', 'create', 'approve', 'revoke'], scope: 'own_farm' },
    { resource: 'partner_directory', actions: ['view'], scope: 'platform' },
    { resource: 'sync_queue', actions: ['view', 'create', 'edit', 'manage'], scope: 'own_farm' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_farm' },
  ],
  farm_manager: [
    { resource: 'farm_records', actions: ['view', 'create', 'edit', 'export'], scope: 'assigned_farm' },
    { resource: 'poultry_houses', actions: ['view', 'create', 'edit'], scope: 'assigned_farm' },
    { resource: 'flock_records', actions: ['view', 'create', 'edit', 'export'], scope: 'assigned_farm' },
    { resource: 'egg_ledger', actions: ['view', 'create', 'edit', 'approve', 'export'], scope: 'assigned_farm' },
    { resource: 'vision_sessions', actions: ['view', 'create', 'edit', 'approve'], scope: 'assigned_farm' },
    { resource: 'health_records', actions: ['view', 'create'], scope: 'assigned_farm' },
    { resource: 'production_intelligence', actions: ['view', 'create', 'export'], scope: 'assigned_farm' },
    { resource: 'local_voice', actions: ['view', 'create', 'export'], scope: 'own_user' },
    { resource: 'herbal_knowledge', actions: ['view'], scope: 'platform' },
    { resource: 'marketplace', actions: ['view', 'create'], scope: 'assigned_farm' },
    { resource: 'consent_sharing', actions: ['view'], scope: 'assigned_farm' },
    { resource: 'partner_directory', actions: ['view'], scope: 'platform' },
    { resource: 'sync_queue', actions: ['view', 'create', 'edit'], scope: 'assigned_farm' },
    { resource: 'audit_logs', actions: ['view'], scope: 'assigned_farm' },
  ],
  farm_worker: [
    { resource: 'farm_records', actions: ['view'], scope: 'assigned_farm' },
    { resource: 'poultry_houses', actions: ['view', 'edit'], scope: 'assigned_farm' },
    { resource: 'flock_records', actions: ['view', 'create'], scope: 'assigned_farm' },
    { resource: 'egg_ledger', actions: ['view', 'create'], scope: 'assigned_farm' },
    { resource: 'vision_sessions', actions: ['view', 'create'], scope: 'assigned_farm' },
    { resource: 'health_records', actions: ['view', 'create'], scope: 'assigned_farm' },
    { resource: 'local_voice', actions: ['view', 'create'], scope: 'own_user' },
    { resource: 'herbal_knowledge', actions: ['view'], scope: 'platform' },
    { resource: 'sync_queue', actions: ['view', 'create'], scope: 'assigned_farm' },
  ],
  veterinary_professional: [
    { resource: 'health_records', actions: ['view', 'create', 'edit', 'approve', 'export'], scope: 'consented_only' },
    { resource: 'farm_records', actions: ['view'], scope: 'consented_only' },
    { resource: 'flock_records', actions: ['view'], scope: 'consented_only' },
    { resource: 'vision_sessions', actions: ['view'], scope: 'consented_only' },
    { resource: 'herbal_knowledge', actions: ['view', 'approve'], scope: 'platform' },
    { resource: 'herbal_research', actions: ['view', 'create', 'approve'], scope: 'platform' },
    { resource: 'local_voice', actions: ['view', 'create'], scope: 'own_user' },
    { resource: 'marketplace', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'consent_sharing', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_user' },
  ],
  herbal_team_member: [
    { resource: 'herbal_knowledge', actions: ['view', 'create', 'edit'], scope: 'own_user' },
    { resource: 'herbal_research', actions: ['view', 'create', 'edit'], scope: 'own_user' },
    { resource: 'marketplace', actions: ['view', 'create', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view', 'create'], scope: 'own_user' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_user' },
  ],
  herbal_reviewer: [
    { resource: 'herbal_knowledge', actions: ['view', 'create', 'edit', 'approve', 'publish', 'revoke'], scope: 'platform' },
    { resource: 'herbal_research', actions: ['view', 'create', 'edit', 'approve', 'publish'], scope: 'platform' },
    { resource: 'marketplace', actions: ['view', 'approve', 'publish'], scope: 'platform' },
    { resource: 'local_voice', actions: ['view', 'create', 'approve'], scope: 'platform' },
    { resource: 'partner_directory', actions: ['view'], scope: 'platform' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_user' },
  ],
  hatchery_operator: [
    { resource: 'hatchery_ops', actions: ['view', 'create', 'edit', 'manage', 'export'], scope: 'own_org' },
    { resource: 'marketplace', actions: ['view', 'create', 'edit', 'manage'], scope: 'own_org' },
    { resource: 'consent_sharing', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_org' },
  ],
  feed_input_supplier: [
    { resource: 'supplier_ops', actions: ['view', 'create', 'edit', 'manage', 'export'], scope: 'own_org' },
    { resource: 'marketplace', actions: ['view', 'create', 'edit', 'manage'], scope: 'own_org' },
    { resource: 'consent_sharing', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_org' },
  ],
  poultry_buyer: [
    { resource: 'buyer_ops', actions: ['view', 'create', 'edit', 'export'], scope: 'own_org' },
    { resource: 'marketplace', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'consent_sharing', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_org' },
  ],
  financial_institution_rep: [
    { resource: 'financial_portal', actions: ['view', 'create', 'export'], scope: 'consented_only' },
    { resource: 'farm_records', actions: ['view', 'export'], scope: 'consented_only' },
    { resource: 'consent_sharing', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_org' },
  ],
  government_officer: [
    { resource: 'government_portal', actions: ['view', 'export'], scope: 'consented_only' },
    { resource: 'production_intelligence', actions: ['view', 'export'], scope: 'consented_only' },
    { resource: 'consent_sharing', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_org' },
  ],
  researcher: [
    { resource: 'herbal_research', actions: ['view', 'create', 'edit', 'export'], scope: 'own_org' },
    { resource: 'herbal_knowledge', actions: ['view', 'create', 'edit'], scope: 'own_org' },
    { resource: 'production_intelligence', actions: ['view', 'export'], scope: 'consented_only' },
    { resource: 'consent_sharing', actions: ['view', 'create'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view', 'create'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_user' },
  ],
  logistics_provider: [
    { resource: 'logistics_deliveries', actions: ['view', 'edit', 'approve'], scope: 'own_org' },
    { resource: 'marketplace', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'partner_directory', actions: ['view', 'edit'], scope: 'own_org' },
    { resource: 'local_voice', actions: ['view'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_org' },
  ],
  developer_partner: [
    { resource: 'developer_integrations', actions: ['view', 'create', 'edit', 'delete', 'manage', 'revoke'], scope: 'own_user' },
    { resource: 'partner_directory', actions: ['view'], scope: 'platform' },
    { resource: 'local_voice', actions: ['view'], scope: 'own_user' },
    { resource: 'audit_logs', actions: ['view'], scope: 'own_user' },
  ],
};

function satisfiesScope(actor: ActorSession, scope: ScopeRule, context?: AuthorizationContext): boolean {
  if (scope === 'platform') return true;
  if (!context) {
    // When evaluating capability at a route/module level without a specific target record ID,
    // verify the actor has the corresponding identity/org/farm binding when required.
    if (scope === 'own_org') return Boolean(actor.organizationId);
    if (scope === 'own_farm') return actor.ownedFarmIds.length > 0;
    if (scope === 'assigned_farm') return actor.assignedFarmIds.length > 0 || actor.ownedFarmIds.length > 0;
    return true;
  }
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
      return context.hasActiveConsent === true || context.farmId === undefined;
  }
}

/**
 * Deny-by-default authorization evaluator used by both route guards and API policy checks.
 */
export function authorize(
  actor: ActorSession | null | undefined,
  action: PermissionAction,
  resource: ResourceDomain,
  context?: AuthorizationContext,
): AuthorizationResult {
  if (!actor) {
    return { allowed: false, reason: 'Authentication required (deny by default).' };
  }
  if (actor.status !== 'active') {
    return { allowed: false, reason: `Account status "${actor.status}" is not authorized for access.` };
  }
  if (!actor.approvedRoleIds.includes(actor.activeRoleId)) {
    return { allowed: false, reason: `Active role "${actor.activeRoleId}" is not in approved roles.` };
  }

  const grants = ROLE_PERMISSION_MATRIX[actor.activeRoleId] ?? [];
  const matching = grants.find((grant) => grant.resource === resource && grant.actions.includes(action));
  if (!matching) {
    return {
      allowed: false,
      reason: `Role "${ROLE_DEFINITIONS[actor.activeRoleId].name}" lacks "${action}" permission on "${resource}".`,
    };
  }
  if (!satisfiesScope(actor, matching.scope, context)) {
    return {
      allowed: false,
      reason: `Scope check "${matching.scope}" failed for "${resource}".`,
    };
  }
  return {
    allowed: true,
    reason: 'Authorized',
    matchedScope: matching.scope,
  };
}

export function canSwitchRole(actor: ActorSession, targetRoleId: RoleId): boolean {
  return actor.status === 'active' && actor.approvedRoleIds.includes(targetRoleId);
}

export function canAssignRoles(actor: ActorSession | null | undefined): boolean {
  return authorize(actor, 'manage', 'rbac_users_roles').allowed;
}

export function isSelfAssignableOnRegistration(roleId: RoleId): boolean {
  return !ROLE_DEFINITIONS[roleId].privileged;
}

export function getRolePermissions(roleId: RoleId): PermissionGrant[] {
  return ROLE_PERMISSION_MATRIX[roleId] ?? [];
}
