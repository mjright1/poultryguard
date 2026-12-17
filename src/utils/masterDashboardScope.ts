import type { ConnectState, FarmState, HerbalNetworkState, RegisteredFarm } from '../api/types';
import { computeCircularMetrics } from '../circular/circularSeed';
import { calculateFccWalletSummary } from '../finance/agriCredit';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import type {
  ActorSession,
  PermissionAction,
  ResourceDomain,
  RoleId,
} from '../rbac/types';
import type { DirectoryUser } from '../state/AuthProvider';

export interface ScopedKpiItem {
  id: 'farms' | 'houses' | 'birds' | 'eggs' | 'users';
  label: string;
  value: string;
  sublabel: string;
  route: string;
  restricted?: boolean;
}

export interface ScopedAlertItem {
  id: string;
  category: 'mortality' | 'production' | 'approval' | 'consent';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  actionLabel: string;
  route: string;
}

export interface ScopedModuleCard {
  id: 'vision' | 'localvoice' | 'herbal' | 'connect' | 'marketplace' | 'credit-coin' | 'circular-economy';
  title: string;
  subtitle: string;
  statLabel: string;
  statValue: string;
  route: string;
  allowed: boolean;
  tone: 'emerald' | 'sky' | 'purple' | 'amber' | 'teal';
}

export interface ScopedQuickAction {
  id: string;
  label: string;
  description: string;
  route: string;
  allowed: boolean;
  lockedReason?: string;
  tone: 'emerald' | 'sky' | 'amber' | 'violet';
}

export interface ScopedActivityEntry {
  id: string;
  category: 'farm' | 'stakeholder' | 'governance';
  title: string;
  detail: string;
  time: string;
  actorLabel: string;
}

export interface MasterDashboardViewModel {
  roleId: RoleId;
  roleName: string;
  scopeBadge: string;
  scopeTitle: string;
  scopeDescription: string;
  scopedFarms: RegisteredFarm[];
  kpis: ScopedKpiItem[];
  primaryMetricLabel: string;
  primaryMetricValue: string;
  primaryMetricDelta: string;
  layRatePercent: number;
  waterStockPercent: number;
  waterStatusLabel: 'Good' | 'Warning';
  layStatusLabel: 'Optimal' | 'Watch';
  modules: ScopedModuleCard[];
  alerts: ScopedAlertItem[];
  activities: ScopedActivityEntry[];
  quickActions: ScopedQuickAction[];
  canExportReport: boolean;
  canViewProductionChart: boolean;
}

type CanFn = (action: PermissionAction, resource: ResourceDomain) => { allowed: boolean };

function resolveRegisteredFarms(state: FarmState): RegisteredFarm[] {
  if (state.extension.registeredFarms?.length) return state.extension.registeredFarms;
  return [
    {
      id: 'farm-kawempe-1',
      name: state.settings.farmName,
      location: 'Kampala, Central Region',
      ownership: 'Owner-operated',
      farmType: 'Layer',
      ownerName: state.settings.profileName,
      createdAt: '2026-01-15',
    },
  ];
}

export function buildMasterDashboardModel(params: {
  actor: ActorSession | null;
  can: CanFn;
  state: FarmState;
  users: DirectoryUser[];
  connect: ConnectState;
  herbs: HerbalNetworkState;
}): MasterDashboardViewModel {
  const { actor, can, state, users, connect, herbs } = params;
  const roleId: RoleId = actor?.activeRoleId ?? 'farmer';
  const roleDef = ROLE_DEFINITIONS[roleId];
  const allFarms = resolveRegisteredFarms(state);

  const canViewFarmRecords = can('view', 'farm_records').allowed;
  const canViewFlocks = can('view', 'flock_records').allowed;
  const canViewEggs = can('view', 'egg_ledger').allowed;
  const canViewHouses = can('view', 'poultry_houses').allowed;
  const canViewHealth = can('view', 'health_records').allowed;
  const canViewAdmin = can('view', 'rbac_users_roles').allowed;
  const canApproveUsers = can('approve', 'rbac_users_roles').allowed;
  const canApproveHerbs = can('approve', 'herbal_knowledge').allowed;
  const canViewAudit = can('view', 'audit_logs').allowed;

  // Compute consented farm IDs for external organizations (Vet, Financial, Govt)
  const approvedOrgConsents = connect.accessRequests.filter(
    (req) =>
      req.status === 'approved' &&
      (!actor?.organizationId || req.organizationId === actor.organizationId),
  );
  const hasOrgConsent = approvedOrgConsents.length > 0;

  // Strictly scope farms according to role + farm bindings
  let scopedFarms: RegisteredFarm[] = [];
  let scopeBadge = 'Scoped Access';
  let scopeTitle = `${roleDef.name} Workspace`;
  let scopeDescription = roleDef.description;

  if (roleId === 'platform_super_admin') {
    scopedFarms = allFarms;
    scopeBadge = 'Platform Scope';
    scopeTitle = 'Platform-Wide Ecosystem Summary';
    scopeDescription =
      'Super Administrator governance across all registered farms, pending stakeholder approvals, audit logs, and system infrastructure.';
  } else if (roleId === 'farmer') {
    const owned = actor?.ownedFarmIds ?? [];
    scopedFarms = owned.length
      ? allFarms.filter((f) => owned.includes(f.id) || f.id === state.extension.activeFarmId)
      : allFarms.slice(0, 1);
    scopeBadge = 'Own Farm Scope';
    scopeTitle = 'Farmer Performance & Estate Overview';
    scopeDescription =
      'Shows only farms you own, your flocks, daily egg collections, data-sharing consents, and farm Quick Actions.';
  } else if (roleId === 'farm_manager') {
    const assigned = actor?.assignedFarmIds ?? [];
    scopedFarms = assigned.length ? allFarms.filter((f) => assigned.includes(f.id)) : [];
    scopeBadge = 'Assigned Farms';
    scopeTitle = 'Assigned Farm Operations Summary';
    scopeDescription =
      'Scoped strictly to farms assigned to you. Platform-wide admin controls and external financial sharing remain restricted.';
  } else if (roleId === 'farm_worker') {
    const assigned = actor?.assignedFarmIds ?? [];
    scopedFarms = assigned.length ? allFarms.filter((f) => assigned.includes(f.id)) : [];
    scopeBadge = 'Field Task Scope';
    scopeTitle = 'Assigned Poultry House & Daily Log View';
    scopeDescription =
      'Operational daily counts, poultry house monitoring, LocalVoice, and CV capture only. Financial and admin records are hidden.';
  } else if (roleId === 'veterinary_professional') {
    const assignedOrConsented = new Set(actor?.assignedFarmIds ?? []);
    if (hasOrgConsent && allFarms[0]) assignedOrConsented.add(allFarms[0].id);
    scopedFarms = allFarms.filter((f) => assignedOrConsented.has(f.id));
    scopeBadge = 'Authorized Clinical Scope';
    scopeTitle = 'Veterinary Authorized Health & Biosecurity Summary';
    scopeDescription =
      'Displays health alerts, mortality telemetry, CV scans, and clinical records only for farms that granted veterinary access.';
  } else if (roleId === 'financial_institution_rep' || roleId === 'government_officer') {
    scopedFarms = hasOrgConsent ? allFarms.slice(0, 1) : [];
    scopeBadge = 'Consented Data Only';
    scopeTitle = `${roleDef.name} Authorized View`;
    scopeDescription =
      'Aggregated metrics are strictly limited to farmers with active, non-expired consent grants in FLOCKORA Connect.';
  } else {
    scopedFarms = [];
    scopeBadge = roleDef.defaultScope === 'platform' ? 'Catalog & Review Scope' : 'Organization Scope';
    scopeTitle = `${roleDef.name} Ecosystem Console`;
    scopeDescription =
      'Private farm flocks, daily egg ledgers, and farm financials are hidden under least-privilege RBAC boundaries.';
  }

  const scopedFarmIds = new Set(scopedFarms.map((f) => f.id));
  const scopedHouses = state.extension.houses.filter((h) => scopedFarmIds.has(h.farmId ?? 'farm-kawempe-1'));
  const scopedFlocks = state.flocks.filter((f) => scopedFarmIds.has(f.farmId ?? 'farm-kawempe-1'));
  const scopedBirds = scopedFlocks.reduce((sum, f) => sum + f.birds, 0);
  const scopedEggs = canViewEggs
    ? state.eggs.reduce((sum, b) => sum + b.count, 0)
    : 0;

  const avgLayPercent = scopedFlocks.length
    ? Math.round(scopedFlocks.reduce((sum, f) => sum + f.targetPercent, 0) / scopedFlocks.length)
    : 0;
  const avgWaterLevel = scopedHouses.length
    ? Math.round(scopedHouses.reduce((sum, h) => sum + (h.waterLevelPercent ?? 80), 0) / scopedHouses.length)
    : 80;

  const pendingUsersCount = users.filter((u) => u.status === 'pending_approval').length;
  const pendingOrgsCount = connect.organizations.filter(
    (o) => o.verificationStatus !== 'verified' && o.verificationStatus !== 'connected',
  ).length;
  const pendingHerbsCount = herbs.records.filter(
    (h) => h.reviewStatus !== 'approved_for_educational_publication' && h.reviewStatus !== 'withdrawn',
  ).length;
  const pendingConsentCount = connect.accessRequests.filter((r) => r.status === 'pending').length;

  const scopedStaffUsers = users.filter((u) =>
    u.ownedFarmIds.some((id: string) => scopedFarmIds.has(id)) ||
    u.assignedFarmIds.some((id: string) => scopedFarmIds.has(id)),
  );

  // 1. Overview Statistics: total farms, houses, birds, eggs, registered users
  const kpis: ScopedKpiItem[] = [
    {
      id: 'farms',
      label: roleId === 'platform_super_admin' ? 'Platform Farms' : 'Authorized Farms',
      value: canViewFarmRecords || roleId === 'platform_super_admin' || canViewHealth ? String(scopedFarms.length) : 'Restricted',
      sublabel: roleId === 'platform_super_admin' ? 'Ecosystem-wide' : scopedFarms[0]?.name ?? 'No farm scope',
      route: canViewFarmRecords ? '/farms' : '/partners',
      restricted: !(canViewFarmRecords || roleId === 'platform_super_admin' || canViewHealth),
    },
    {
      id: 'houses',
      label: 'Poultry Houses',
      value: canViewHouses || roleId === 'platform_super_admin'
        ? String(roleId === 'platform_super_admin' ? state.extension.houses.length : scopedHouses.length)
        : canViewHealth
          ? String(scopedHouses.length)
          : 'Restricted',
      sublabel: canViewHouses ? 'Monitored coops' : 'Health-only access',
      route: canViewHouses ? '/farms/houses' : '/portal/veterinary',
      restricted: !(canViewHouses || roleId === 'platform_super_admin' || canViewHealth),
    },
    {
      id: 'birds',
      label: 'Active Birds',
      value: canViewFlocks || roleId === 'platform_super_admin'
        ? (roleId === 'platform_super_admin'
            ? state.flocks.reduce((s, f) => s + f.birds, 0)
            : scopedBirds
          ).toLocaleString()
        : 'Restricted',
      sublabel: canViewFlocks || roleId === 'platform_super_admin'
        ? `${roleId === 'platform_super_admin' ? state.flocks.length : scopedFlocks.length} active flocks`
        : 'Requires flock_records',
      route: canViewFlocks ? '/farms/flocks' : '/partners',
      restricted: !(canViewFlocks || roleId === 'platform_super_admin'),
    },
    {
      id: 'eggs',
      label: 'Eggs Collected',
      value: canViewEggs ? scopedEggs.toLocaleString() : 'Restricted',
      sublabel: canViewEggs ? `${state.eggs.length} batches logged` : 'Private ledger',
      route: canViewEggs ? '/eggs' : '/partners',
      restricted: !canViewEggs,
    },
    {
      id: 'users',
      label: roleId === 'platform_super_admin' ? 'Registered Users' : 'Team / Stakeholders',
      value: canViewAdmin
        ? String(users.length)
        : canViewFarmRecords
          ? String(Math.max(scopedStaffUsers.length, 1))
          : String(connect.organizations.length),
      sublabel: canViewAdmin
        ? `${pendingUsersCount} pending approval`
        : canViewFarmRecords
          ? 'Assigned farm team'
          : 'Connected institutions',
      route: canViewAdmin ? '/admin/users' : canViewFarmRecords ? '/farms/staff' : '/partners',
    },
  ];

  // 3. System Modules (Computer Vision, LocalVoice, Herbal Network, Connect, Marketplace)
  const visionCount = (state.extension.visionSessions ?? []).filter(
    (v) => roleId === 'platform_super_admin' || scopedFarmIds.has(v.farmId),
  ).length;
  const approvedHerbsCount = herbs.records.filter(
    (h) => h.reviewStatus === 'approved_for_educational_publication',
  ).length;
  const fccSummary = calculateFccWalletSummary(state);

  const modules: ScopedModuleCard[] = [
    {
      id: 'vision',
      title: 'Computer Vision',
      subtitle: 'Flock Vision & Egg Vision',
      statLabel: 'Sessions',
      statValue: can('view', 'vision_sessions').allowed ? String(visionCount) : 'Locked',
      route: '/vision',
      allowed: can('view', 'vision_sessions').allowed,
      tone: 'emerald',
    },
    {
      id: 'localvoice',
      title: 'LocalVoice',
      subtitle: 'Multilingual AI & Offline Packs',
      statLabel: 'Languages',
      statValue: '17 active',
      route: '/localvoice',
      allowed: can('view', 'local_voice').allowed,
      tone: 'sky',
    },
    {
      id: 'herbal',
      title: 'Herbal Network',
      subtitle: 'Ethnoveterinary Knowledge',
      statLabel: 'Approved Herbs',
      statValue: String(approvedHerbsCount),
      route: can('create', 'herbal_knowledge').allowed || canApproveHerbs ? '/portal/herbal' : '/herbal',
      allowed: can('view', 'herbal_knowledge').allowed,
      tone: 'purple',
    },
    {
      id: 'connect',
      title: 'FLOCKORA Connect',
      subtitle: 'Institutions & Data Consents',
      statLabel: 'Partners',
      statValue: String(connect.organizations.length),
      route: '/partners',
      allowed: can('view', 'partner_directory').allowed || can('view', 'consent_sharing').allowed,
      tone: 'amber',
    },
    {
      id: 'marketplace',
      title: 'Marketplace',
      subtitle: 'Inputs, Hatcheries & Buyers',
      statLabel: 'Verified Offers',
      statValue: String(herbs.products.length + state.extension.buyers.length),
      route: '/market',
      allowed: can('view', 'marketplace').allowed,
      tone: 'teal',
    },
    {
      id: 'credit-coin',
      title: 'Flockora Credit Coin',
      subtitle: 'Collateral-Free Loans (1 FCC = UGX 1)',
      statLabel: 'Available Credit',
      statValue: `${fccSummary.remainingCreditFcc.toLocaleString()} FCC`,
      route: '/credit-coin',
      allowed: can('view', 'local_voice').allowed,
      tone: 'amber',
    },
    {
      id: 'circular-economy',
      title: 'Circular Economy',
      subtitle: 'Manure, Compost & Biogas',
      statLabel: 'Est. Biogas Yield',
      statValue: `${computeCircularMetrics(state).estimatedBiogasM3Day} m³/day`,
      route: '/circular-economy',
      allowed: can('view', 'farm_records').allowed,
      tone: 'emerald',
    },
  ];

  // 5. Alerts and Notifications (mortality alerts, production risks, pending approvals)
  const alerts: ScopedAlertItem[] = [];

  if (canApproveUsers && pendingUsersCount > 0) {
    alerts.push({
      id: 'alert-pending-users',
      category: 'approval',
      severity: 'warning',
      title: `${pendingUsersCount} stakeholder account(s) pending approval`,
      detail: 'Verify identity documents before granting privileged portal roles.',
      actionLabel: 'Review Users',
      route: '/admin/users',
    });
  }
  if (canApproveUsers && pendingOrgsCount > 0) {
    alerts.push({
      id: 'alert-pending-orgs',
      category: 'approval',
      severity: 'info',
      title: `${pendingOrgsCount} institutional partner(s) awaiting verification`,
      detail: 'Complete verification checks in FLOCKORA Connect.',
      actionLabel: 'Verify Partners',
      route: '/partners',
    });
  }
  if (canApproveHerbs && pendingHerbsCount > 0) {
    alerts.push({
      id: 'alert-pending-herbs',
      category: 'approval',
      severity: 'info',
      title: `${pendingHerbsCount} herbal record(s) awaiting scientific/safety review`,
      detail: 'Advance evidence review status before farmer publication.',
      actionLabel: 'Review Herbs',
      route: '/portal/herbal',
    });
  }
  if (roleId === 'farmer' && pendingConsentCount > 0) {
    alerts.push({
      id: 'alert-pending-consent',
      category: 'consent',
      severity: 'warning',
      title: `${pendingConsentCount} external data-sharing request(s) awaiting consent`,
      detail: 'Approve or reject time-limited farm data access in Connect.',
      actionLabel: 'Manage Consent',
      route: '/admin/data-permissions',
    });
  }

  if (canViewFlocks || canViewHealth || roleId === 'platform_super_admin') {
    const reviewFlocks = (roleId === 'platform_super_admin' ? state.flocks : scopedFlocks).filter(
      (f) => f.health === 'Review' || (f.mortality ?? 0) >= 10,
    );
    reviewFlocks.forEach((f) => {
      alerts.push({
        id: `alert-flock-${f.id}`,
        category: 'mortality',
        severity: 'critical',
        title: `Mortality / health review flagged on ${f.id} (${f.breed})`,
        detail: `${f.house} · ${f.mortality ?? 0} mortalities recorded (${f.birds} live birds).`,
        actionLabel: canViewHealth ? 'Inspect Health' : 'Open Flocks',
        route: roleId === 'veterinary_professional' ? '/portal/veterinary' : '/farms/records',
      });
    });

    (roleId === 'platform_super_admin' ? state.extension.houses : scopedHouses)
      .filter((h) => h.temperature >= 28 || (h.waterLevelPercent ?? 80) < 40)
      .forEach((h) => {
        alerts.push({
          id: `alert-house-${h.id}`,
          category: 'production',
          severity: 'warning',
          title: `Production & climate risk in ${h.name}`,
          detail: `Temp ${h.temperature}°C · Humidity ${h.humidity}% · Water ${h.waterLevelPercent ?? 80}%.`,
          actionLabel: 'Check Monitoring',
          route: canViewHouses ? '/farms/monitoring' : '/portal/veterinary',
        });
      });
  }

  if (canViewFarmRecords) {
    state.extension.alerts
      .filter((a) => a.status === 'Open')
      .slice(0, 2)
      .forEach((a) => {
        alerts.push({
          id: `ext-alert-${a.id}`,
          category: a.severity === 'High' ? 'mortality' : 'production',
          severity: a.severity === 'High' ? 'critical' : 'warning',
          title: a.title,
          detail: `${a.category} · ${a.detail}`,
          actionLabel: 'Open Alerts',
          route: '/alerts',
        });
      });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'alert-clear',
      category: 'production',
      severity: 'info',
      title: 'No critical alerts inside your authorized scope',
      detail: `Active role "${roleDef.name}" has zero unresolved high-risk alerts right now.`,
      actionLabel: 'View Workspace',
      route: roleDef.portalId === 'developer' ? '/portal/developer' : '/partners',
    });
  }

  // 4. Recent Activities strictly filtered by permissions
  const activities: ScopedActivityEntry[] = [];
  if (canViewFarmRecords || roleId === 'platform_super_admin') {
    (state.extension.dailyFarmRecords ?? [])
      .filter((rec) => roleId === 'platform_super_admin' || scopedFarmIds.has(rec.farmId))
      .slice(0, 3)
      .forEach((rec) => {
        activities.push({
          id: `rec-${rec.id}`,
          category: 'farm',
          title: `Daily log: ${rec.houseName} (${rec.feedUsedKg} kg ${rec.feedType})`,
          detail: `${rec.waterLiters} L water · ${rec.mortalityCount} mortality · ${rec.healthObservation}`,
          time: rec.recordedAt,
          actorLabel: rec.recordedBy,
        });
      });
  }

  if (canViewAudit || canViewFarmRecords || canViewHealth) {
    state.audit
      .filter((entry) => {
        if (roleId === 'platform_super_admin') return true;
        const txt = `${entry.action} ${entry.detail}`.toLowerCase();
        if (roleId === 'veterinary_professional') {
          return txt.includes('health') || txt.includes('vaccin') || txt.includes('herb') || txt.includes('vision') || txt.includes('mortality');
        }
        if (roleId === 'herbal_team_member' || roleId === 'herbal_reviewer') {
          return txt.includes('herb') || txt.includes('research');
        }
        if (roleId === 'developer_partner') {
          return txt.includes('api') || txt.includes('connect') || txt.includes('integration');
        }
        return !txt.includes('rbac') && !txt.includes('suspended');
      })
      .slice(0, 5)
      .forEach((entry) => {
        const lower = `${entry.action} ${entry.detail}`.toLowerCase();
        const category: ScopedActivityEntry['category'] =
          lower.includes('role') || lower.includes('permission') || lower.includes('user')
            ? 'governance'
            : lower.includes('connect') || lower.includes('partner') || lower.includes('herb')
              ? 'stakeholder'
              : 'farm';
        activities.push({
          id: entry.id,
          category,
          title: entry.action,
          detail: entry.detail,
          time: entry.occurredAt,
          actorLabel: roleDef.name,
        });
      });
  }

  // 7. Quick Actions: Register farm, Add flock, Record eggs, Analyse video (+ role-native action)
  const canCreateFarm = can('create', 'farm_records').allowed && roleId === 'farmer';
  const canCreateFlock = can('create', 'flock_records').allowed;
  const canCreateEgg = can('create', 'egg_ledger').allowed;
  const canCreateVision = can('create', 'vision_sessions').allowed;

  const quickActions: ScopedQuickAction[] = [
    {
      id: 'qa-register-farm',
      label: 'Register a Farm',
      description: 'Onboard farm estate & houses',
      route: '/farms/registration',
      allowed: canCreateFarm || roleId === 'platform_super_admin',
      lockedReason: 'Requires Farm Owner or Admin',
      tone: 'emerald',
    },
    {
      id: 'qa-add-flock',
      label: 'Add a Flock',
      description: 'Stock breed, birds & house',
      route: '/farms/flocks',
      allowed: canCreateFlock,
      lockedReason: 'Requires flock_records create',
      tone: 'sky',
    },
    {
      id: 'qa-record-eggs',
      label: 'Record Eggs',
      description: 'Log collection in Egg Ledger',
      route: '/eggs?action=capture',
      allowed: canCreateEgg,
      lockedReason: 'Requires egg_ledger create',
      tone: 'amber',
    },
    {
      id: 'qa-analyse-video',
      label: 'Analyse a Video',
      description: 'Run Flock or Egg Vision scan',
      route: '/vision?tab=flock',
      allowed: canCreateVision,
      lockedReason: 'Requires vision_sessions create',
      tone: 'violet',
    },
  ];

  // Add role-specific primary quick action when stakeholder is Farmer, Admin, Vet, Herbal, or Partner
  if (roleId === 'farmer' || roleId === 'farm_manager') {
    quickActions.unshift({
      id: 'qa-credit-coin',
      label: 'Flockora Credit Coin (FCC)',
      description: `${fccSummary.remainingCreditFcc.toLocaleString()} FCC wallet · Apply & buy inputs`,
      route: '/credit-coin',
      allowed: true,
      tone: 'amber',
    });
  } else if (roleId === 'platform_super_admin') {
    quickActions.unshift({
      id: 'qa-admin-approve',
      label: 'Approve Pending Users',
      description: `${pendingUsersCount} account(s) waiting`,
      route: '/admin/users',
      allowed: true,
      tone: 'emerald',
    });
  } else if (roleId === 'veterinary_professional') {
    quickActions.unshift({
      id: 'qa-vet-consult',
      label: 'Veterinary Health Records',
      description: 'Review authorized flocks & Rx',
      route: '/portal/veterinary',
      allowed: true,
      tone: 'sky',
    });
  } else if (roleId === 'herbal_team_member' || roleId === 'herbal_reviewer') {
    quickActions.unshift({
      id: 'qa-herbal-portal',
      label: roleId === 'herbal_reviewer' ? 'Review Herbal Queue' : 'Submit Herb Record',
      description: `${pendingHerbsCount} pending review`,
      route: '/portal/herbal',
      allowed: true,
      tone: 'emerald',
    });
  }

  const healthyFlockCount = (roleId === 'platform_super_admin' ? state.flocks : scopedFlocks).filter(
    (f) => f.health === 'Healthy',
  ).length;
  const totalVisibleFlocks = (roleId === 'platform_super_admin' ? state.flocks : scopedFlocks).length;
  const healthScore = totalVisibleFlocks
    ? Math.round((healthyFlockCount / totalVisibleFlocks) * 90 + (avgLayPercent >= 85 ? 8.2 : 4.5))
    : 94.0;

  return {
    roleId,
    roleName: roleDef.name,
    scopeBadge,
    scopeTitle,
    scopeDescription,
    scopedFarms,
    kpis,
    primaryMetricLabel:
      roleId === 'platform_super_admin'
        ? 'Platform Health & Adoption Score'
        : roleId === 'veterinary_professional'
          ? 'Authorized Flock Health Score'
          : canViewFlocks || canViewFarmRecords
            ? 'Overall Health & Production Score'
            : 'Workspace Compliance Index',
    primaryMetricValue: `${Math.min(99.5, healthScore).toFixed(1)}%`,
    primaryMetricDelta: roleId === 'farm_worker' ? 'Task Ready' : '+2.4%',
    layRatePercent: avgLayPercent || 92,
    waterStockPercent: avgWaterLevel,
    waterStatusLabel: avgWaterLevel >= 65 ? 'Good' : 'Warning',
    layStatusLabel: (avgLayPercent || 92) >= 80 ? 'Optimal' : 'Watch',
    modules,
    alerts,
    activities,
    quickActions,
    canExportReport: can('export', 'production_intelligence').allowed || can('export', 'farm_records').allowed || roleId === 'platform_super_admin',
    canViewProductionChart: canViewFarmRecords || canViewFlocks || canViewHealth || roleId === 'platform_super_admin',
  };
}
