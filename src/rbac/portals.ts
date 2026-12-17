import type { PermissionAction, PortalId, ResourceDomain, RoleId } from './types';
import { ROLE_DEFINITIONS } from './matrix';

export interface PortalNavItem {
  id: string;
  label: string;
  translationKey?: string;
  route: string;
  requiredResource: ResourceDomain;
  requiredAction: PermissionAction;
}

export interface PortalNavGroup {
  id: string;
  label: string;
  translationKey?: string;
  items: PortalNavItem[];
}

export interface PortalDefinition {
  id: PortalId;
  title: string;
  eyebrow: string;
  description: string;
  homeRoute: string;
  sections: string[];
  navGroups: PortalNavGroup[];
}

export const PORTAL_DEFINITIONS: Record<PortalId, PortalDefinition> = {
  farmer: {
    id: 'farmer',
    title: 'Farmer Portal',
    eyebrow: 'PRODUCER WORKSPACE',
    description: 'Manage farms, poultry houses, flocks, egg ledger, Computer Vision, LocalVoice, Herbal Network, marketplace, and data sharing.',
    homeRoute: '/',
    sections: [
      'Dashboard',
      'My Farms',
      'Poultry Houses',
      'Flocks',
      'Egg Ledger',
      'Computer Vision',
      'LocalVoice',
      'Herbal Network',
      'Marketplace',
      'Production Reports',
      'Data Permissions',
      'Synchronization History',
    ],
    navGroups: [
      {
        id: 'farm-command',
        label: '1. Farm Command Centre',
        items: [
          { id: 'overview', label: 'Overview', translationKey: 'overview', route: '/', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'master-dashboard', label: 'Master Dashboard', route: '/master-dashboard', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'farms', label: 'Farm Management', route: '/farms', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'flocks', label: 'Farms & Flocks', translationKey: 'flocks', route: '/flocks', requiredResource: 'flock_records', requiredAction: 'view' },
          { id: 'houses', label: 'Houses', translationKey: 'houses', route: '/houses', requiredResource: 'poultry_houses', requiredAction: 'view' },
          { id: 'weather', label: 'Weather', translationKey: 'weather', route: '/weather', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'farm-geo', label: 'Farm map', translationKey: 'farmGeo', route: '/farm-geo', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'eggs', label: 'Egg ledger', translationKey: 'eggs', route: '/eggs', requiredResource: 'egg_ledger', requiredAction: 'view' },
        ],
      },
      {
        id: 'computer-vision',
        label: '2. Computer Vision Centre',
        items: [
          { id: 'vision', label: 'Flock Vision', route: '/portal/vision?tab=flock', requiredResource: 'vision_sessions', requiredAction: 'view' },
          { id: 'vision-egg', label: 'Egg Vision', route: '/portal/vision?tab=egg', requiredResource: 'vision_sessions', requiredAction: 'view' },
          { id: 'sensors-cam', label: 'Camera management', route: '/sensors?tab=cameras', requiredResource: 'poultry_houses', requiredAction: 'view' },
          { id: 'vision-history', label: 'Detection history', route: '/portal/vision?tab=history', requiredResource: 'vision_sessions', requiredAction: 'view' },
        ],
      },
      {
        id: 'ai-intelligence',
        label: '3. AI & Poultry Intelligence',
        items: [
          { id: 'disease-intel', label: 'Disease Intelligence Centre', route: '/disease-intelligence', requiredResource: 'health_records', requiredAction: 'view' },
          { id: 'predict', label: 'Predictions', translationKey: 'predict', route: '/predict', requiredResource: 'production_intelligence', requiredAction: 'view' },
          { id: 'alerts', label: 'Alerts', translationKey: 'alerts', route: '/alerts', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'analytics', label: 'Analytics', translationKey: 'analytics', route: '/analytics', requiredResource: 'production_intelligence', requiredAction: 'view' },
          { id: 'reports', label: 'Production intelligence', translationKey: 'reports', route: '/reports', requiredResource: 'production_intelligence', requiredAction: 'view' },
        ],
      },
      {
        id: 'localvoice-pillar',
        label: '4. LocalVoice',
        items: [
          { id: 'localvoice', label: 'AI assistant', route: '/localvoice?tab=assistant', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'settings-lang', label: 'Languages', route: '/settings?tab=regional', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'localvoice-offline', label: 'Voice & Offline packs', route: '/localvoice?tab=offline', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'knowledge', label: 'Knowledge', translationKey: 'knowledge', route: '/knowledge', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'herbal', label: 'Herbal practices', route: '/portal/herbal-network', requiredResource: 'herbal_knowledge', requiredAction: 'view' },
        ],
      },
      {
        id: 'farmtrust-pillar',
        label: '5. FarmTrust',
        items: [
          { id: 'traceability', label: 'Traceability', translationKey: 'traceability', route: '/traceability', requiredResource: 'consent_sharing', requiredAction: 'view' },
          { id: 'cooperative', label: 'Farm identity', route: '/cooperative', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'flocks-health', label: 'Health records', route: '/flocks?tab=health', requiredResource: 'flock_records', requiredAction: 'view' },
          { id: 'finance', label: 'Financial credentials', route: '/finance', requiredResource: 'farm_records', requiredAction: 'export' },
        ],
      },
      {
        id: 'connect-pillar',
        label: '6. FLOCKORA Connect',
        items: [
          { id: 'partners', label: 'Institutions', translationKey: 'partners', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
          { id: 'coop-connect', label: 'Cooperatives', route: '/cooperative?tab=requests', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'dev-docs', label: 'APIs', route: '/portal/developer?section=docs', requiredResource: 'developer_integrations', requiredAction: 'view' },
          { id: 'traceability-req', label: 'Permissions', route: '/traceability?tab=requests', requiredResource: 'consent_sharing', requiredAction: 'view' },
          { id: 'dev-apps', label: 'Integrations', route: '/portal/developer?section=apps', requiredResource: 'developer_integrations', requiredAction: 'view' },
        ],
      },
      {
        id: 'marketplace-pillar',
        label: '7. Poultry Marketplace',
        items: [
          { id: 'market', label: 'Buyers', route: '/market?tab=buyers', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'market-inputs', label: 'Sellers & Inputs', route: '/market?tab=inputs', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'market-herbal', label: 'Poultry products', route: '/market?tab=herbal', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'partners-market', label: 'Market connections', route: '/partners?filter=supply', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'platform-admin-pillar',
        label: '8. Platform Administration',
        items: [
          { id: 'admin-users', label: 'Users', route: '/admin?tab=users', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-roles', label: 'Roles', route: '/admin?tab=permissions', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-data-perms', label: 'Data permissions', route: '/admin/data-permissions', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'sensors', label: 'Devices', route: '/sensors', requiredResource: 'poultry_houses', requiredAction: 'view' },
          { id: 'sync', label: 'Synchronization', translationKey: 'sync', route: '/sync', requiredResource: 'sync_queue', requiredAction: 'view' },
          { id: 'settings', label: 'Settings', translationKey: 'settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'admin-sec', label: 'Security', route: '/admin?tab=security', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
        ],
      },
      {
        id: 'fcc-pillar',
        label: '9. Flockora Credit Coin',
        items: [
          { id: 'fcc-wallet', label: 'FCC Credit Wallet', route: '/credit-coin', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'fcc-analysis', label: '1. Data & Valuation', route: '/credit-coin?tab=analysis', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'fcc-request', label: '2. Credit & Emergency', route: '/credit-coin?tab=request', requiredResource: 'farm_records', requiredAction: 'export' },
          { id: 'fcc-spend', label: '3. Access Funds (Feeds/Meds)', route: '/credit-coin?tab=spend', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'fcc-repay', label: '4. Automated Repayment', route: '/credit-coin?tab=repay', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'fcc-monitoring', label: '5. Asset Monitoring', route: '/credit-coin?tab=monitoring', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'fcc-stakeholders', label: 'Stakeholders & SDGs', route: '/credit-coin?tab=stakeholders', requiredResource: 'local_voice', requiredAction: 'view' },
        ],
      },
    ],
  },
  herbal_team: {
    id: 'herbal_team',
    title: 'Herbal Team Portal',
    eyebrow: 'FLOCKORA HERBAL NETWORK',
    description: 'Manage traditional herb documentation, research evidence, review workflows, farmer questions, and approved herbal products.',
    homeRoute: '/portal/herbal',
    sections: [
      'Herbal Dashboard',
      'Knowledge Repository',
      'Submit Herb Information',
      'Research Projects',
      'Product Management',
      'Farmer Questions',
      'Review Status',
      'Contribution History',
    ],
    navGroups: [
      {
        id: 'herbal-core',
        label: 'Herbal Workspace',
        items: [
          { id: 'herbal-home', label: 'Herbal Dashboard', route: '/portal/herbal', requiredResource: 'herbal_knowledge', requiredAction: 'view' },
          { id: 'herbal-repo', label: 'Knowledge Repository', route: '/portal/herbal?section=repository', requiredResource: 'herbal_knowledge', requiredAction: 'view' },
          { id: 'herbal-submit', label: 'Submit Herb Information', route: '/portal/herbal?section=submit', requiredResource: 'herbal_knowledge', requiredAction: 'create' },
          { id: 'herbal-research', label: 'Research Projects', route: '/portal/herbal?section=research', requiredResource: 'herbal_research', requiredAction: 'view' },
          { id: 'herbal-products', label: 'Product Management', route: '/portal/herbal?section=products', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'herbal-questions', label: 'Farmer Questions', route: '/portal/herbal?section=questions', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'herbal-status', label: 'Review Status', route: '/portal/herbal?section=review', requiredResource: 'herbal_knowledge', requiredAction: 'view' },
          { id: 'herbal-history', label: 'Contribution History', route: '/portal/herbal?section=history', requiredResource: 'audit_logs', requiredAction: 'view' },
        ],
      },
      {
        id: 'herbal-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  veterinary: {
    id: 'veterinary',
    title: 'Veterinary Portal',
    eyebrow: 'ANIMAL HEALTH & BIOSECURITY',
    description: 'Review assigned farms, health observations, vaccinations, treatment records, and clinical recommendations.',
    homeRoute: '/portal/veterinary',
    sections: [
      'Veterinary Dashboard',
      'Assigned Farmers',
      'Health Records',
      'Vaccination Records',
      'Treatment Records',
      'Health Observations',
      'Veterinary Recommendations',
    ],
    navGroups: [
      {
        id: 'vet-core',
        label: 'Veterinary Workspace',
        items: [
          { id: 'vet-home', label: 'Veterinary Dashboard', route: '/portal/veterinary', requiredResource: 'health_records', requiredAction: 'view' },
          { id: 'vet-disease', label: 'Disease Intelligence Centre', route: '/disease-intelligence', requiredResource: 'health_records', requiredAction: 'view' },
          { id: 'vet-master', label: 'Master Dashboard', route: '/master-dashboard', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'vet-farmers', label: 'Assigned Farmers', route: '/portal/veterinary?section=farmers', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'vet-health', label: 'Health Records', route: '/portal/veterinary?section=health', requiredResource: 'health_records', requiredAction: 'view' },
          { id: 'vet-vaccines', label: 'Vaccination Records', route: '/portal/veterinary?section=vaccinations', requiredResource: 'health_records', requiredAction: 'view' },
          { id: 'vet-treatments', label: 'Treatment Records', route: '/portal/veterinary?section=treatments', requiredResource: 'health_records', requiredAction: 'view' },
          { id: 'vet-herbal', label: 'Herbal Safety Review', route: '/portal/herbal', requiredResource: 'herbal_knowledge', requiredAction: 'view' },
        ],
      },
      {
        id: 'vet-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  hatchery: {
    id: 'hatchery',
    title: 'Hatchery Portal',
    eyebrow: 'BREEDING & HATCHERY OPERATIONS',
    description: 'Publish chick availability, manage hatchery production records, customer requests, and orders.',
    homeRoute: '/portal/hatchery',
    sections: ['Hatchery Dashboard', 'Hatchery Profile', 'Chick Availability', 'Production Records', 'Orders', 'Customer Requests'],
    navGroups: [
      {
        id: 'hatchery-core',
        label: 'Hatchery Operations',
        items: [
          { id: 'hatchery-home', label: 'Hatchery Dashboard', route: '/portal/hatchery', requiredResource: 'hatchery_ops', requiredAction: 'view' },
          { id: 'hatchery-profile', label: 'Hatchery Profile', route: '/portal/hatchery?section=profile', requiredResource: 'hatchery_ops', requiredAction: 'view' },
          { id: 'hatchery-chicks', label: 'Chick Availability', route: '/portal/hatchery?section=availability', requiredResource: 'hatchery_ops', requiredAction: 'view' },
          { id: 'hatchery-orders', label: 'Orders & Requests', route: '/portal/hatchery?section=orders', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'partners', label: 'FLOCKORA Connect', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'hatchery-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  supplier: {
    id: 'supplier',
    title: 'Supplier Portal',
    eyebrow: 'FEED & INPUT SUPPLY',
    description: 'Manage feed and veterinary input catalogues, stock levels, orders, and sales records.',
    homeRoute: '/portal/supplier',
    sections: ['Supplier Dashboard', 'Product Catalogue', 'Inventory', 'Orders', 'Customer Requests', 'Sales Records'],
    navGroups: [
      {
        id: 'supplier-core',
        label: 'Supplier Operations',
        items: [
          { id: 'supplier-home', label: 'Supplier Dashboard', route: '/portal/supplier', requiredResource: 'supplier_ops', requiredAction: 'view' },
          { id: 'supplier-catalogue', label: 'Product Catalogue', route: '/portal/supplier?section=catalogue', requiredResource: 'supplier_ops', requiredAction: 'view' },
          { id: 'supplier-inventory', label: 'Inventory', route: '/portal/supplier?section=inventory', requiredResource: 'supplier_ops', requiredAction: 'view' },
          { id: 'supplier-orders', label: 'Orders & Sales', route: '/portal/supplier?section=orders', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'fcc-supplier', label: 'Flockora Credit Coin (FCC)', route: '/credit-coin?tab=spend', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'partners', label: 'FLOCKORA Connect', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'supplier-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  buyer: {
    id: 'buyer',
    title: 'Buyer Portal',
    eyebrow: 'POULTRY & EGG PROCUREMENT',
    description: 'Browse authorized poultry and egg listings, submit purchase requests, and verify consented batch traceability.',
    homeRoute: '/portal/buyer',
    sections: ['Buyer Dashboard', 'Poultry Listings', 'Egg Listings', 'Purchase Requests', 'Orders', 'Transactions'],
    navGroups: [
      {
        id: 'buyer-core',
        label: 'Buyer Workspace',
        items: [
          { id: 'buyer-home', label: 'Buyer Dashboard', route: '/portal/buyer', requiredResource: 'buyer_ops', requiredAction: 'view' },
          { id: 'buyer-poultry', label: 'Poultry & Egg Listings', route: '/portal/buyer?section=listings', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'buyer-orders', label: 'Purchase Requests & Orders', route: '/portal/buyer?section=orders', requiredResource: 'buyer_ops', requiredAction: 'view' },
          { id: 'market', label: 'Marketplace', route: '/market', requiredResource: 'marketplace', requiredAction: 'view' },
          { id: 'traceability', label: 'Consented Traceability', route: '/traceability', requiredResource: 'consent_sharing', requiredAction: 'view' },
        ],
      },
      {
        id: 'buyer-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  financial: {
    id: 'financial',
    title: 'Financial Institution Portal',
    eyebrow: 'BANKS & SACCOS (CONSENTED ACCESS)',
    description: 'Inspect only farmer-authorized production credentials and consent logs. Credit decisions remain independent.',
    homeRoute: '/portal/financial',
    sections: ['Institutional Dashboard', 'Authorized Farmer Information', 'Production Credentials', 'Approved Data Requests', 'Consent Records'],
    navGroups: [
      {
        id: 'financial-core',
        label: 'Financial Review',
        items: [
          { id: 'fin-home', label: 'Institutional Dashboard', route: '/portal/financial', requiredResource: 'financial_portal', requiredAction: 'view' },
          { id: 'fcc-fin', label: 'Flockora Credit Coin (FCC)', route: '/credit-coin?tab=request', requiredResource: 'financial_portal', requiredAction: 'view' },
          { id: 'fin-farmers', label: 'Authorized Farmers', route: '/portal/financial?section=farmers', requiredResource: 'farm_records', requiredAction: 'view' },
          { id: 'fin-consents', label: 'Consent Records', route: '/traceability', requiredResource: 'consent_sharing', requiredAction: 'view' },
          { id: 'partners', label: 'FLOCKORA Connect', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'fin-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  government: {
    id: 'government',
    title: 'Government Portal',
    eyebrow: 'PUBLIC SECTOR & STANDARDS',
    description: 'Review approved sector reports and authorized aggregate poultry statistics with explicit consent boundaries.',
    homeRoute: '/portal/government',
    sections: ['Institutional Dashboard', 'Approved Reports', 'Authorized Aggregate Data', 'Relevant Sector Information'],
    navGroups: [
      {
        id: 'gov-core',
        label: 'Sector Oversight',
        items: [
          { id: 'gov-home', label: 'Institutional Dashboard', route: '/portal/government', requiredResource: 'government_portal', requiredAction: 'view' },
          { id: 'fcc-gov', label: 'Flockora Credit Coin Impact', route: '/credit-coin?tab=stakeholders', requiredResource: 'government_portal', requiredAction: 'view' },
          { id: 'gov-disease', label: 'Disease Surveillance Map', route: '/disease-intelligence', requiredResource: 'government_portal', requiredAction: 'view' },
          { id: 'gov-reports', label: 'Approved Reports', route: '/reports', requiredResource: 'production_intelligence', requiredAction: 'view' },
          { id: 'gov-analytics', label: 'Authorized Aggregate Data', route: '/analytics', requiredResource: 'production_intelligence', requiredAction: 'view' },
          { id: 'partners', label: 'FLOCKORA Connect', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'gov-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  research: {
    id: 'research',
    title: 'Research Portal',
    eyebrow: 'ACADEMIC & BOTANICAL RESEARCH',
    description: 'Collaborate on herbal and poultry research projects, inspect approved datasets, and manage publications.',
    homeRoute: '/portal/research',
    sections: ['Research Projects', 'Approved Datasets', 'Publications', 'Research Requests', 'Analysis Tools'],
    navGroups: [
      {
        id: 'res-core',
        label: 'Research Workspace',
        items: [
          { id: 'res-home', label: 'Research Projects', route: '/portal/research', requiredResource: 'herbal_research', requiredAction: 'view' },
          { id: 'res-herbal', label: 'Herbal Repository', route: '/portal/herbal', requiredResource: 'herbal_knowledge', requiredAction: 'view' },
          { id: 'res-analytics', label: 'Analysis Tools', route: '/analytics', requiredResource: 'production_intelligence', requiredAction: 'view' },
          { id: 'partners', label: 'FLOCKORA Connect', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'res-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  logistics: {
    id: 'logistics',
    title: 'Logistics Portal',
    eyebrow: 'COLD-CHAIN & COLLECTION DISPATCH',
    description: 'Manage assigned farm collection requests, transit status updates, and delivery confirmations.',
    homeRoute: '/portal/logistics',
    sections: ['Assigned Deliveries', 'Collection Requests', 'Delivery Status', 'Relevant Customer Information'],
    navGroups: [
      {
        id: 'log-core',
        label: 'Dispatch Workspace',
        items: [
          { id: 'log-home', label: 'Assigned Deliveries', route: '/portal/logistics', requiredResource: 'logistics_deliveries', requiredAction: 'view' },
          { id: 'log-requests', label: 'Collection Requests', route: '/portal/logistics?section=requests', requiredResource: 'logistics_deliveries', requiredAction: 'view' },
          { id: 'partners', label: 'FLOCKORA Connect', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'log-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  developer: {
    id: 'developer',
    title: 'Developer Portal',
    eyebrow: 'API & INTEGRATION SANDBOX',
    description: 'Read OpenAPI documentation, register integration applications, request API scopes, and inspect integration logs.',
    homeRoute: '/portal/developer',
    sections: ['API Documentation', 'Applications', 'Integration Requests', 'Access Permissions', 'API Logs', 'Integration Status'],
    navGroups: [
      {
        id: 'dev-core',
        label: 'Integration Workspace',
        items: [
          { id: 'dev-home', label: 'Developer Console', route: '/portal/developer', requiredResource: 'developer_integrations', requiredAction: 'view' },
          { id: 'dev-docs', label: 'API Documentation', route: '/portal/developer?section=docs', requiredResource: 'developer_integrations', requiredAction: 'view' },
          { id: 'dev-apps', label: 'Applications & Keys', route: '/portal/developer?section=apps', requiredResource: 'developer_integrations', requiredAction: 'view' },
          { id: 'dev-logs', label: 'API & Error Logs', route: '/portal/developer?section=logs', requiredResource: 'developer_integrations', requiredAction: 'view' },
          { id: 'partners', label: 'Organization Directory', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'view' },
        ],
      },
      {
        id: 'dev-settings',
        label: 'Account',
        items: [{ id: 'settings', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' }],
      },
    ],
  },
  admin: {
    id: 'admin',
    title: 'Administrator Portal',
    eyebrow: 'PLATFORM GOVERNANCE & SECURITY',
    description: 'Control users, role approvals, organization verification, permission policies, integrations, and security audit trails.',
    homeRoute: '/admin',
    sections: [
      'Platform Dashboard',
      'Users and Roles',
      'Institutional Management',
      'Permissions',
      'Integration Management',
      'Audit Logs',
      'Security Settings',
      'System Configuration',
    ],
    navGroups: [
      {
        id: 'admin-core',
        label: 'Governance & Access',
        items: [
          { id: 'admin-master', label: 'Master Dashboard', route: '/master-dashboard', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'admin-users', label: '1. User Management', route: '/admin/users', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-roles', label: '2. Role Management', route: '/admin/roles', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-perms', label: '3. Permission Management', route: '/admin/permissions', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-scope', label: '4. Farm & Org Access', route: '/admin/farm-access', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-audit', label: '5. Audit Logs', route: '/admin/audit', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-consent', label: '6. Data Permissions', route: '/admin/data-permissions', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
        ],
      },
      {
        id: 'admin-ecosystem',
        label: 'Ecosystem Links',
        items: [
          { id: 'admin-partners', label: 'Institutional Connect', route: '/partners', requiredResource: 'partner_directory', requiredAction: 'approve' },
          { id: 'fcc-admin', label: 'Flockora Credit Coin (FCC)', route: '/credit-coin', requiredResource: 'local_voice', requiredAction: 'view' },
          { id: 'admin-herbal', label: 'Herbal Governance', route: '/portal/herbal', requiredResource: 'herbal_knowledge', requiredAction: 'approve' },
          { id: 'admin-sec', label: 'Security Posture', route: '/admin/security', requiredResource: 'rbac_users_roles', requiredAction: 'view' },
          { id: 'admin-config', label: 'Settings', route: '/settings', requiredResource: 'local_voice', requiredAction: 'view' },
        ],
      },
    ],
  },
};

export function getPortalForRole(roleId: RoleId): PortalDefinition {
  return PORTAL_DEFINITIONS[ROLE_DEFINITIONS[roleId].portalId];
}
