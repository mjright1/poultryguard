-- FLOCKORA — Initial PostgreSQL Relational Schema Migration (001)
-- Covers RBAC, Organizations, Farms, Houses, Flocks, Egg Ledger, Vision Sessions,
-- Herbal Knowledge & Research, Marketplace, FLOCKORA Connect, Consents, Audit Logs, and Sync.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ORGANIZATIONS & PARTNERS
CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'government', 'bank', 'sacco', 'insurer', 'buyer', 'hatchery',
    'feed_supplier', 'veterinary_provider', 'herbal_team',
    'research_institution', 'laboratory', 'development_org',
    'logistics_provider', 'technology_provider', 'cooperative', 'farm_enterprise'
  )),
  service_description TEXT NOT NULL DEFAULT '',
  service_locations TEXT[] NOT NULL DEFAULT '{}',
  contact_email TEXT,
  contact_phone TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'suspended')),
  integration_status TEXT NOT NULL DEFAULT 'directory_only' CHECK (integration_status IN ('directory_only', 'simulated', 'sandbox', 'production')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE partner_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workflow_focus TEXT NOT NULL,
  eligibility_note TEXT NOT NULL DEFAULT '',
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. USERS, ROLES & PERMISSIONS
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'lg', 'nyn', 'ttj')),
  preferred_country TEXT NOT NULL DEFAULT 'UG',
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'pending_approval' CHECK (status IN ('active', 'pending_approval', 'suspended', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  id TEXT PRIMARY KEY CHECK (id IN (
    'platform_super_admin', 'farmer', 'farm_manager', 'farm_worker',
    'veterinary_professional', 'herbal_team_member', 'herbal_reviewer',
    'hatchery_operator', 'feed_input_supplier', 'poultry_buyer',
    'financial_institution_rep', 'government_officer', 'researcher',
    'logistics_provider', 'developer_partner'
  )),
  display_name TEXT NOT NULL,
  portal_id TEXT NOT NULL,
  is_privileged BOOLEAN NOT NULL DEFAULT false,
  description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('view', 'create', 'edit', 'delete', 'approve', 'publish', 'export', 'share', 'manage', 'revoke')),
  scope_rule TEXT NOT NULL CHECK (scope_rule IN ('platform', 'own_farm', 'assigned_farm', 'own_org', 'consented_only', 'own_user')),
  UNIQUE (resource, action, scope_rule)
);

CREATE TABLE role_permissions (
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE user_role_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'pending', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role_id, organization_id)
);

-- 3. FARMS, POULTRY HOUSES, FLOCKS & EGG LEDGER
CREATE TABLE farms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  district TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL DEFAULT 'UG',
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE farm_user_assignments (
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assignment_role TEXT NOT NULL CHECK (assignment_role IN ('manager', 'worker', 'veterinary_assigned')),
  PRIMARY KEY (farm_id, user_id)
);

CREATE TABLE poultry_houses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  house_type TEXT NOT NULL,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  maintenance_status TEXT NOT NULL DEFAULT 'Scheduled',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE flocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  house_id UUID REFERENCES poultry_houses(id) ON DELETE SET NULL,
  flock_code TEXT NOT NULL,
  breed TEXT NOT NULL,
  bird_count INTEGER NOT NULL CHECK (bird_count >= 0),
  target_lay_percent NUMERIC(5, 2) NOT NULL DEFAULT 90.00,
  health_status TEXT NOT NULL DEFAULT 'Healthy',
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (farm_id, flock_code)
);

CREATE TABLE egg_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  house_id UUID REFERENCES poultry_houses(id) ON DELETE SET NULL,
  flock_id UUID REFERENCES flocks(id) ON DELETE SET NULL,
  batch_code TEXT NOT NULL,
  grade TEXT NOT NULL CHECK (grade IN ('Large', 'Medium', 'Mixed')),
  egg_count INTEGER NOT NULL CHECK (egg_count > 0),
  quality_percent NUMERIC(5, 2) NOT NULL CHECK (quality_percent >= 0 AND quality_percent <= 100),
  reconciliation_status TEXT NOT NULL DEFAULT 'Needs review' CHECK (reconciliation_status IN ('Needs review', 'Reconciled')),
  collected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reconciled_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reconciled_at TIMESTAMPTZ,
  source_vision_session_id UUID UNIQUE,
  idempotency_key TEXT UNIQUE,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. COMPUTER VISION SESSIONS
CREATE TABLE vision_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vision_mode TEXT NOT NULL CHECK (vision_mode IN ('flock_vision', 'egg_vision')),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  house_id UUID REFERENCES poultry_houses(id) ON DELETE SET NULL,
  video_source TEXT NOT NULL,
  model_version TEXT NOT NULL,
  model_available BOOLEAN NOT NULL DEFAULT false,
  original_detected_count INTEGER CHECK (original_detected_count >= 0),
  reviewed_count INTEGER CHECK (reviewed_count >= 0),
  uncertain_count INTEGER NOT NULL DEFAULT 0,
  reviewer_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  processing_status TEXT NOT NULL CHECK (processing_status IN ('awaiting_model', 'queued', 'processing', 'awaiting_review', 'reviewed', 'failed')),
  posted_to_egg_ledger BOOLEAN NOT NULL DEFAULT false,
  session_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

ALTER TABLE egg_records
  ADD CONSTRAINT fk_egg_records_vision_session
  FOREIGN KEY (source_vision_session_id) REFERENCES vision_sessions(id) ON DELETE SET NULL;

-- 5. HERBAL KNOWLEDGE & RESEARCH NETWORK
CREATE TABLE herbal_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contributor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  common_name TEXT NOT NULL,
  scientific_name TEXT NOT NULL,
  local_names JSONB NOT NULL DEFAULT '{}'::jsonb,
  plant_description TEXT NOT NULL,
  plant_parts_used TEXT[] NOT NULL DEFAULT '{}',
  traditional_applications TEXT NOT NULL,
  available_research TEXT NOT NULL DEFAULT '',
  evidence_limitations TEXT NOT NULL DEFAULT '',
  safety_considerations TEXT NOT NULL DEFAULT '',
  veterinary_guidance TEXT NOT NULL DEFAULT '',
  references_list TEXT[] NOT NULL DEFAULT '{}',
  review_status TEXT NOT NULL DEFAULT 'submitted' CHECK (review_status IN (
    'submitted', 'awaiting_review', 'identification_assessed', 'evidence_reviewed',
    'safety_review_completed', 'approved_for_educational_publication', 'restricted', 'withdrawn'
  )),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE research_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  traditional_knowledge_consent BOOLEAN NOT NULL DEFAULT false,
  attribution_terms TEXT NOT NULL DEFAULT '',
  benefit_sharing_terms TEXT NOT NULL DEFAULT '',
  confidentiality_level TEXT NOT NULL DEFAULT 'restricted' CHECK (confidentiality_level IN ('restricted', 'consortium', 'public_summary')),
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN ('proposed', 'active', 'under_review', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. MARKETPLACE PRODUCTS
CREATE TABLE marketplace_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  seller_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  category TEXT NOT NULL CHECK (category IN (
    'feed_input', 'day_old_chicks', 'live_poultry', 'table_eggs',
    'raw_botanical', 'processed_botanical', 'herbal_poultry_product',
    'veterinary_service', 'logistics_service'
  )),
  title TEXT NOT NULL,
  batch_code TEXT,
  processing_notes TEXT,
  quality_evidence TEXT,
  regulatory_status TEXT NOT NULL DEFAULT 'unverified' CHECK (regulatory_status IN ('unverified', 'herbal_reviewed', 'approved_veterinary_herbal', 'licensed_input')),
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity >= 0),
  unit TEXT NOT NULL,
  unit_price NUMERIC(14, 2) NOT NULL CHECK (unit_price >= 0),
  currency TEXT NOT NULL DEFAULT 'UGX',
  published BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. CONSENT & DATA SHARING (FLOCKORA CONNECT)
CREATE TABLE consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  farm_id UUID NOT NULL REFERENCES farms(id) ON DELETE CASCADE,
  granter_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  recipient_org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  data_categories TEXT[] NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'expired', 'revoked')),
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. DEVELOPER INTEGRATION APPLICATIONS
CREATE TABLE integration_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  organization_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  app_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  requested_scopes TEXT[] NOT NULL DEFAULT '{}',
  approved_scopes TEXT[] NOT NULL DEFAULT '{}',
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'suspended', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. AUDIT LOGS & OFFLINE SYNCHRONIZATION EVENTS
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_role_id TEXT REFERENCES roles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource TEXT NOT NULL,
  resource_id TEXT,
  decision TEXT NOT NULL CHECK (decision IN ('allow', 'deny', 'info')),
  detail TEXT NOT NULL DEFAULT '',
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE synchronization_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  farm_id UUID REFERENCES farms(id) ON DELETE CASCADE,
  client_device_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  sync_status TEXT NOT NULL CHECK (sync_status IN ('queued', 'applied', 'duplicate_ignored', 'conflict', 'resolved', 'failed')),
  conflict_reason TEXT,
  resolution_choice TEXT CHECK (resolution_choice IN ('keep_local', 'keep_server', 'merge')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  synced_at TIMESTAMPTZ
);

-- INDEXES FOR QUERY PERFORMANCE & ACCESS CONTROL
CREATE INDEX idx_users_org ON users(organization_id);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_role_assignments_user ON user_role_assignments(user_id, status);
CREATE INDEX idx_farms_owner ON farms(owner_user_id);
CREATE INDEX idx_flocks_farm ON flocks(farm_id);
CREATE INDEX idx_egg_records_farm_collected ON egg_records(farm_id, collected_at DESC);
CREATE INDEX idx_vision_sessions_farm ON vision_sessions(farm_id, created_at DESC);
CREATE INDEX idx_herbal_records_status ON herbal_records(review_status);
CREATE INDEX idx_marketplace_category_pub ON marketplace_products(category, published);
CREATE INDEX idx_consents_farm_org ON consent_records(farm_id, recipient_org_id, status);
CREATE INDEX idx_audit_logs_actor_time ON audit_logs(actor_user_id, occurred_at DESC);
CREATE INDEX idx_sync_events_user_status ON synchronization_events(user_id, sync_status);
