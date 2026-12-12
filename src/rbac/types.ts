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

export type ScopeRule =
  | 'platform'
  | 'own_farm'
  | 'assigned_farm'
  | 'own_org'
  | 'consented_only'
  | 'own_user';

export type PortalId =
  | 'farmer'
  | 'herbal_team'
  | 'veterinary'
  | 'hatchery'
  | 'supplier'
  | 'buyer'
  | 'financial'
  | 'government'
  | 'research'
  | 'logistics'
  | 'developer'
  | 'admin';

export type AccountStatus = 'active' | 'pending_approval' | 'suspended' | 'revoked';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  portalId: PortalId;
  description: string;
  privileged: boolean;
  defaultScope: ScopeRule;
}

export interface PermissionGrant {
  resource: ResourceDomain;
  actions: PermissionAction[];
  scope: ScopeRule;
}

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
  avatarDataUrl?: string;
  country?: string;
  preferredLanguage?: string;
  /** Indicates whether this session is a local demo profile vs backend-verified JWT */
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

export interface AuthorizationResult {
  allowed: boolean;
  reason: string;
  matchedScope?: ScopeRule;
}
