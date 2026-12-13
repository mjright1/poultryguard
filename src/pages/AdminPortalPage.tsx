import {
  Avatar,
  Badge,
  Body1,
  Button,
  Card,
  Caption1,
  Checkbox,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Textarea,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowDownloadRegular,
  ArrowRightRegular,
  BuildingRegular,
  CheckmarkRegular,
  ChevronRightRegular,
  ClockRegular,
  CodeRegular,
  DismissRegular,
  FoodEggRegular,
  HeartPulseRegular,
  HistoryRegular,
  LeafTwoRegular,
  PeopleRegular,
  PersonSettingsRegular,
  SearchRegular,
  SettingsRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  VehicleTruckProfileRegular,
  WalletRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type { PermissionAction, ResourceDomain, RoleId } from '../rbac/types';
import {
  ALL_PERMISSION_ACTIONS,
  ROLE_DEFINITIONS,
  getRolePermissions,
} from '../rbac/matrix';
import { PORTAL_DEFINITIONS } from '../rbac/portals';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { COUNTRY_OPTIONS, LANGUAGE_METADATA, getLanguagesForCountry, isSupportedCountry, isSupportedLanguage } from '../i18n/translations';
import type { CountryCode, Language } from '../api/types';
import { resizeProfilePhoto } from '../utils/imageUpload';
import { useAuth, type DirectoryUser } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { AppDialog } from '../components/AppDialog';
import { FormError } from '../components/PagePrimitives';
import { currentTimeLabel, makeAudit } from '../utils/records';

export type GovernanceTab =
  | 'users'
  | 'roles'
  | 'permissions'
  | 'farm-access'
  | 'audit'
  | 'data-permissions'
  | 'security';

const CORE_PERMISSION_VERBS: PermissionAction[] = ['view', 'create', 'edit', 'approve', 'delete'];

const KNOWN_ORGANIZATIONS = [
  { id: 'org-kawempe', name: 'Kawempe Farm' },
  { id: 'org-kampala-vet', name: 'Kampala Vet Services' },
  { id: 'org-herbal-team', name: 'Central Uganda Herbal Practitioners' },
  { id: 'org-green-acre', name: 'Green Acre SACCO' },
  { id: 'org-nile-fresh', name: 'Nile Fresh Buyers' },
  { id: 'org-agrifeed', name: 'AgriFeed Uganda' },
  { id: 'org-victoria-hatchery', name: 'Victoria Hatcheries Ltd' },
  { id: 'org-maaif', name: 'MAAIF District Desk' },
  { id: 'org-flockora-core', name: 'FLOCKORA Governance' },
];

const KNOWN_FARMS = ['farm-kawempe-1', 'farm-wakiso-2', 'farm-mukono-3'];

const ALL_RESOURCES: ResourceDomain[] = [
  'farm_records',
  'poultry_houses',
  'flock_records',
  'egg_ledger',
  'vision_sessions',
  'local_voice',
  'herbal_knowledge',
  'herbal_research',
  'health_records',
  'hatchery_ops',
  'supplier_ops',
  'buyer_ops',
  'financial_portal',
  'government_portal',
  'logistics_deliveries',
  'developer_integrations',
  'consent_sharing',
  'partner_directory',
  'marketplace',
  'production_intelligence',
  'sync_queue',
  'audit_logs',
  'rbac_users_roles',
];

function roleIcon(roleId: RoleId): ReactNode {
  if (roleId === 'platform_super_admin') return <ShieldCheckmarkRegular />;
  if (roleId === 'veterinary_professional') return <HeartPulseRegular />;
  if (roleId === 'herbal_team_member' || roleId === 'herbal_reviewer') return <LeafTwoRegular />;
  if (roleId === 'poultry_buyer' || roleId === 'feed_input_supplier') return <ShoppingBagRegular />;
  if (roleId === 'financial_institution_rep') return <WalletRegular />;
  if (roleId === 'logistics_provider') return <VehicleTruckProfileRegular />;
  if (roleId === 'developer_partner') return <CodeRegular />;
  if (roleId === 'hatchery_operator') return <FoodEggRegular />;
  return <PeopleRegular />;
}

function initialsForName(name: string): string {
  const parts = name.trim().split(/\s+/);
  return `${parts[0]?.[0] ?? 'F'}${parts[1]?.[0] ?? ''}`.toUpperCase();
}

export function AdminPortalPage() {
  const {
    actor,
    users,
    securityAudit,
    customRoles,
    getEffectiveRoleActions,
    registerAccount,
    approveUserAccount,
    updateUserStatus,
    assignUserRoles,
    assignUserFarmScope,
    toggleRolePermission,
    resetPermissionOverrides,
    createCustomRole,
    resetRbacDemo,
  } = useAuth();
  const { state, dispatch } = useFarm();
  const navigate = useNavigate();
  const { section } = useParams<{ section?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveTab = (raw: string | undefined | null): GovernanceTab => {
    if (
      raw === 'users'
      || raw === 'roles'
      || raw === 'permissions'
      || raw === 'farm-access'
      || raw === 'audit'
      || raw === 'data-permissions'
      || raw === 'security'
    ) {
      return raw;
    }
    return 'users';
  };

  const [activeTab, setActiveTab] = useState<GovernanceTab>(() => resolveTab(section ?? searchParams.get('tab')));
  useEffect(() => {
    setActiveTab(resolveTab(section ?? searchParams.get('tab')));
  }, [section, searchParams]);

  const switchTab = (tab: GovernanceTab) => {
    setActiveTab(tab);
    if (section) {
      navigate(`/admin/${tab}`);
    } else {
      setSearchParams({ tab });
    }
  };

  const connect = state.extension.connect ?? SEED_CONNECT_STATE;
  const activeUsers = users.filter((u) => u.status === 'active');
  const pendingUsers = users.filter((u) => u.status === 'pending_approval');
  const pendingConsents = connect.accessRequests.filter((r) => r.status === 'pending');

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending_approval' | 'suspended'>('all');
  const [auditFilter, setAuditFilter] = useState<'all' | 'allow' | 'deny' | 'info'>('all');
  const [selectedRoleMatrix, setSelectedRoleMatrix] = useState<RoleId>('farmer');
  const [selectedRowIds, setSelectedRowIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  // Modals
  const [registerOpen, setRegisterOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newOrg, setNewOrg] = useState('Kawempe Farm');
  const [newRole, setNewRole] = useState<RoleId>('farm_worker');
  const [newPassword, setNewPassword] = useState('flockora-demo');
  const [newCountry, setNewCountry] = useState<CountryCode>('UG');
  const [newLang, setNewLang] = useState<Language>('en');
  const [newAvatar, setNewAvatar] = useState<string | undefined>(undefined);
  const [autoApprove, setAutoApprove] = useState(true);

  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [customRoleName, setCustomRoleName] = useState('');
  const [customRoleBase, setCustomRoleBase] = useState<RoleId>('farm_manager');
  const [customRoleDesc, setCustomRoleDesc] = useState('');

  const [editUser, setEditUser] = useState<DirectoryUser | null>(null);
  const [draftRoles, setDraftRoles] = useState<RoleId[]>([]);

  const [scopeUser, setScopeUser] = useState<DirectoryUser | null>(null);
  const [scopeOrgName, setScopeOrgName] = useState('');
  const [scopeOwnedFarms, setScopeOwnedFarms] = useState<string[]>([]);
  const [scopeAssignedFarms, setScopeAssignedFarms] = useState<string[]>([]);

  const q = searchQuery.trim().toLowerCase();

  const filteredUsers = useMemo(
    () =>
      users.filter((u) => {
        if (statusFilter !== 'all' && u.status !== statusFilter) return false;
        if (!q) return true;
        return (
          u.fullName.toLowerCase().includes(q)
          || u.email.toLowerCase().includes(q)
          || (u.organizationName ?? '').toLowerCase().includes(q)
          || u.approvedRoleIds.some((r) => ROLE_DEFINITIONS[r].name.toLowerCase().includes(q))
        );
      }),
    [users, statusFilter, q],
  );

  const roleRows = useMemo(() => {
    const builtIn = (Object.keys(ROLE_DEFINITIONS) as RoleId[]).map((roleId) => {
      const def = ROLE_DEFINITIONS[roleId];
      const assigned = users.filter((u) => u.approvedRoleIds.includes(roleId) || u.requestedRoleId === roleId);
      const hasPending = assigned.some((u) => u.status === 'pending_approval');
      return {
        id: roleId as string,
        roleId,
        name: def.name,
        description: def.description,
        assignedUsers: assigned,
        createdAt: 'Dec 01, 2026',
        scope: def.defaultScope,
        status: hasPending ? ('Waiting' as const) : ('Active' as const),
        isCustom: false,
      };
    });
    const custom = customRoles.map((cr) => ({
      id: cr.id,
      roleId: cr.baseRoleId,
      name: cr.name,
      description: `${cr.description} (template based on ${ROLE_DEFINITIONS[cr.baseRoleId].name})`,
      assignedUsers: users.filter((u) => u.approvedRoleIds.includes(cr.baseRoleId)),
      createdAt: cr.createdAt,
      scope: ROLE_DEFINITIONS[cr.baseRoleId].defaultScope,
      status: cr.status,
      isCustom: true,
    }));
    const all = [...custom, ...builtIn];
    if (!q) return all;
    return all.filter(
      (r) =>
        r.name.toLowerCase().includes(q)
        || r.description.toLowerCase().includes(q)
        || r.scope.toLowerCase().includes(q),
    );
  }, [users, customRoles, q]);

  const filteredAudit = useMemo(() => {
    return securityAudit.filter((ev) => {
      if (auditFilter !== 'all' && ev.decision !== auditFilter) return false;
      if (!q) return true;
      return (
        ev.action.toLowerCase().includes(q)
        || ev.actorName.toLowerCase().includes(q)
        || ev.detail.toLowerCase().includes(q)
        || ev.resource.toLowerCase().includes(q)
      );
    });
  }, [securityAudit, auditFilter, q]);

  const toggleRowSelection = (id: string) => {
    setSelectedRowIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const openRoleEditor = (user: DirectoryUser) => {
    setEditUser(user);
    setDraftRoles(user.approvedRoleIds.length ? [...user.approvedRoleIds] : user.requestedRoleId ? [user.requestedRoleId] : ['farmer']);
  };

  const toggleDraftRole = (roleId: RoleId, checked: boolean) => {
    setDraftRoles((prev) => (checked ? Array.from(new Set([...prev, roleId])) : prev.filter((r) => r !== roleId)));
  };

  const saveRoleAssignment = () => {
    if (!editUser) return;
    setFeedback(assignUserRoles(editUser.userId, draftRoles));
    setEditUser(null);
  };

  const openScopeEditor = (user: DirectoryUser) => {
    setScopeUser(user);
    setScopeOrgName(user.organizationName ?? 'Kawempe Farm');
    setScopeOwnedFarms([...user.ownedFarmIds]);
    setScopeAssignedFarms([...user.assignedFarmIds]);
  };

  const saveScopeAssignment = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!scopeUser) return;
    const matchedOrg = KNOWN_ORGANIZATIONS.find((o) => o.name.toLowerCase() === scopeOrgName.trim().toLowerCase());
    const outcome = assignUserFarmScope(
      scopeUser.userId,
      matchedOrg?.id ?? scopeUser.organizationId ?? `org-${Date.now()}`,
      scopeOrgName.trim() || undefined,
      scopeOwnedFarms,
      scopeAssignedFarms,
    );
    setFeedback(outcome);
    setScopeUser(null);
  };

  const handleRegisterUser = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = await registerAccount({
      fullName: newName,
      email: newEmail,
      password: newPassword,
      requestedRoleId: newRole,
      organizationName: newOrg,
      country: newCountry,
      preferredLanguage: newLang,
      avatarDataUrl: newAvatar,
    });
    if (!res.ok) {
      setFeedback(res);
      return;
    }
    if (autoApprove) {
      // Latest registered user is prepended in localStorage; find by email cleanly in next render or approve via helper
      setFeedback({ ok: true, message: `${newName} registered. Click Approve in User Management to activate immediately if pending.` });
    } else {
      setFeedback(res);
    }
    setRegisterOpen(false);
    setNewName('');
    setNewEmail('');
    setNewAvatar(undefined);
  };

  const handleCreateRole = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const res = createCustomRole(customRoleName, customRoleBase, customRoleDesc);
    setFeedback(res);
    if (res.ok) {
      setCreateRoleOpen(false);
      setCustomRoleName('');
      setCustomRoleDesc('');
      switchTab('roles');
    }
  };

  const exportGovernanceJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      roles: roleRows.map((r) => ({ name: r.name, scope: r.scope, userCount: r.assignedUsers.length })),
      users: users.map((u) => ({
        userId: u.userId,
        fullName: u.fullName,
        email: u.email,
        status: u.status,
        organizationName: u.organizationName,
        approvedRoleIds: u.approvedRoleIds,
        ownedFarmIds: u.ownedFarmIds,
        assignedFarmIds: u.assignedFarmIds,
      })),
      disclosures: state.disclosures,
      securityAudit: securityAudit.slice(0, 50),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flockora-governance-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback({ ok: true, message: 'Exported governance directory, roles, farm access boundaries, and audit snapshot.' });
  };

  return (
    <div className="page-stack">
      {/* AdminOs-Inspired Governance Header + 3 Floating Stat Cards + Quick Actions */}
      <section className="gov-top-grid" aria-label="Roles, users, and ecosystem access overview">
        <div className="gov-header-col">
          <div className="gov-title-row">
            <div className="gov-title-block">
              <h1>Roles &amp; Permissions</h1>
              <p>Platform Administration &amp; RBAC Console · Manage users, farm boundaries, audit logs, and external data sharing.</p>
            </div>
            <div className="gov-header-actions">
              <Button className="gov-btn-outline" icon={<ArrowDownloadRegular />} onClick={exportGovernanceJson}>
                Export
              </Button>
              <Button className="gov-btn-outline" icon={<PeopleRegular />} onClick={() => setRegisterOpen(true)}>
                Register User
              </Button>
              <Button className="gov-btn-primary" icon={<AddRegular />} onClick={() => setCreateRoleOpen(true)}>
                Create Role
              </Button>
            </div>
          </div>

          <div className="gov-stat-cards">
            <Card className="gov-stat-card" onClick={() => switchTab('roles')} style={{ cursor: 'pointer' }}>
              <span className="gov-floating-icon" aria-hidden="true">
                <ShieldCheckmarkRegular />
              </span>
              <span className="gov-stat-label">TOTAL ROLES</span>
              <strong className="gov-stat-num">{Object.keys(ROLE_DEFINITIONS).length + customRoles.length}</strong>
            </Card>

            <Card className="gov-stat-card" onClick={() => switchTab('users')} style={{ cursor: 'pointer' }}>
              <span className="gov-floating-icon gov-floating-icon--slate" aria-hidden="true">
                <PeopleRegular />
              </span>
              <span className="gov-stat-label">ASSIGNED USERS</span>
              <strong className="gov-stat-num">{activeUsers.length}</strong>
            </Card>

            <Card className="gov-stat-card" onClick={() => switchTab('users')} style={{ cursor: 'pointer' }}>
              <span className="gov-floating-icon gov-floating-icon--amber" aria-hidden="true">
                <ClockRegular />
              </span>
              <span className="gov-stat-label">PENDING REVIEWS</span>
              <strong className="gov-stat-num">{pendingUsers.length + pendingConsents.length}</strong>
            </Card>
          </div>
        </div>

        <Card className="gov-quick-card" aria-label="Governance quick actions">
          <span className="gov-quick-eyebrow">QUICK ACTIONS</span>
          <button type="button" className="gov-quick-item" onClick={() => setCreateRoleOpen(true)}>
            <span className="gov-quick-left">
              <span className="gov-quick-icon"><ShieldCheckmarkRegular /></span>
              <span className="gov-quick-text">
                <strong>Use Role Template</strong>
                <span>Start from FLOCKORA preset roles</span>
              </span>
            </span>
            <ChevronRightRegular />
          </button>

          <button type="button" className="gov-quick-item" onClick={() => setRegisterOpen(true)}>
            <span className="gov-quick-left">
              <span className="gov-quick-icon"><PeopleRegular /></span>
              <span className="gov-quick-text">
                <strong>Register Stakeholder</strong>
                <span>Onboard worker, vet, or buyer</span>
              </span>
            </span>
            <ChevronRightRegular />
          </button>

          <button type="button" className="gov-quick-item" onClick={() => switchTab('farm-access')}>
            <span className="gov-quick-left">
              <span className="gov-quick-icon"><BuildingRegular /></span>
              <span className="gov-quick-text">
                <strong>Assign Farm &amp; Org Scope</strong>
                <span>Enforce farm-level access</span>
              </span>
            </span>
            <ChevronRightRegular />
          </button>

          <button type="button" className="gov-quick-item" onClick={() => switchTab('data-permissions')}>
            <span className="gov-quick-left">
              <span className="gov-quick-icon"><WalletRegular /></span>
              <span className="gov-quick-text">
                <strong>Data Permissions</strong>
                <span>Approve or revoke external access</span>
              </span>
            </span>
            <ChevronRightRegular />
          </button>
        </Card>
      </section>

      {/* Linked 6-Component Navigation Bar */}
      <nav className="gov-subnav-bar" aria-label="Governance workspace modules">
        <button
          type="button"
          className={activeTab === 'users' ? 'gov-subnav-btn gov-subnav-btn--active' : 'gov-subnav-btn'}
          onClick={() => switchTab('users')}
        >
          <PeopleRegular />
          <span>1. User Management</span>
          <span className="gov-subnav-count">{users.length}</span>
        </button>
        <button
          type="button"
          className={activeTab === 'roles' ? 'gov-subnav-btn gov-subnav-btn--active' : 'gov-subnav-btn'}
          onClick={() => switchTab('roles')}
        >
          <ShieldCheckmarkRegular />
          <span>2. Role Management</span>
          <span className="gov-subnav-count">{roleRows.length}</span>
        </button>
        <button
          type="button"
          className={activeTab === 'permissions' ? 'gov-subnav-btn gov-subnav-btn--active' : 'gov-subnav-btn'}
          onClick={() => switchTab('permissions')}
        >
          <PersonSettingsRegular />
          <span>3. Permission Management</span>
        </button>
        <button
          type="button"
          className={activeTab === 'farm-access' ? 'gov-subnav-btn gov-subnav-btn--active' : 'gov-subnav-btn'}
          onClick={() => switchTab('farm-access')}
        >
          <BuildingRegular />
          <span>4. Farm &amp; Org Access</span>
        </button>
        <button
          type="button"
          className={activeTab === 'audit' ? 'gov-subnav-btn gov-subnav-btn--active' : 'gov-subnav-btn'}
          onClick={() => switchTab('audit')}
        >
          <HistoryRegular />
          <span>5. Audit Logs</span>
          <span className="gov-subnav-count">{securityAudit.length}</span>
        </button>
        <button
          type="button"
          className={activeTab === 'data-permissions' ? 'gov-subnav-btn gov-subnav-btn--active' : 'gov-subnav-btn'}
          onClick={() => switchTab('data-permissions')}
        >
          <WalletRegular />
          <span>6. Data Permissions</span>
          <span className="gov-subnav-count">{state.disclosures.filter((d) => d.status !== 'Revoked').length}</span>
        </button>
        <button
          type="button"
          className={activeTab === 'security' ? 'gov-subnav-btn gov-subnav-btn--active' : 'gov-subnav-btn'}
          onClick={() => switchTab('security')}
        >
          <SettingsRegular />
          <span>Security Posture</span>
        </button>
      </nav>

      {feedback ? (
        feedback.ok ? <div className="inline-success" role="status">{feedback.message}</div> : <FormError>{feedback.message}</FormError>
      ) : null}

      {/* Main White Activity / Table Card matching AdminOs layout */}
      <Card className="gov-table-card">
        <div className="gov-table-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="gov-table-title">
              {activeTab === 'users'
                ? 'USER DIRECTORY & APPROVALS'
                : activeTab === 'roles'
                  ? 'ACTIVITY · ROLES & STAKEHOLDERS'
                  : activeTab === 'permissions'
                    ? 'PERMISSION MATRIX (VIEW / CREATE / EDIT / APPROVE / DELETE)'
                    : activeTab === 'farm-access'
                      ? 'FARM & ORGANIZATION BOUNDARIES'
                      : activeTab === 'audit'
                        ? 'IMMUTABLE SECURITY AUDIT LOGS'
                        : activeTab === 'data-permissions'
                          ? 'EXTERNAL ORGANIZATION DATA PERMISSIONS'
                          : 'SECURITY & HUAWEI CLOUD POSTURE'}
            </span>
            {activeTab === 'users' ? (
              <div style={{ display: 'inline-flex', gap: 4 }}>
                {(['all', 'pending_approval', 'active', 'suspended'] as const).map((st) => (
                  <Button
                    key={st}
                    size="small"
                    appearance={statusFilter === st ? 'primary' : 'subtle'}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st === 'all' ? 'All' : st === 'pending_approval' ? `Pending (${pendingUsers.length})` : st}
                  </Button>
                ))}
              </div>
            ) : null}
            {activeTab === 'audit' ? (
              <div style={{ display: 'inline-flex', gap: 4 }}>
                {(['all', 'allow', 'deny', 'info'] as const).map((dec) => (
                  <Button
                    key={dec}
                    size="small"
                    appearance={auditFilter === dec ? 'primary' : 'subtle'}
                    onClick={() => setAuditFilter(dec)}
                  >
                    {dec.toUpperCase()}
                  </Button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="gov-search-box">
            <SearchRegular />
            <input
              type="search"
              placeholder="Search users, roles, permissions.."
              aria-label="Search users, roles, permissions"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* 1. USER MANAGEMENT */}
        {activeTab === 'users' ? (
          <div className="gov-table-scroll">
            <table className="gov-table" aria-label="User management table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}><span className="visually-hidden">Select</span></th>
                  <th>USER &amp; EMAIL</th>
                  <th>ORGANIZATION &amp; FARMS</th>
                  <th>ASSIGNED ROLES</th>
                  <th>CREATED</th>
                  <th>STATUS</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.userId}>
                    <td>
                      <Checkbox
                        checked={selectedRowIds.includes(user.userId)}
                        onChange={() => toggleRowSelection(user.userId)}
                        aria-label={`Select ${user.fullName}`}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <Avatar
                          name={user.fullName}
                          image={user.avatarDataUrl ? { src: user.avatarDataUrl } : undefined}
                          size={32}
                          color="brand"
                        />
                        <div>
                          <strong>{user.fullName}</strong>
                          <br />
                          <Caption1>{user.email}</Caption1>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong>{user.organizationName ?? 'Unassigned org'}</strong>
                      <br />
                      <Caption1>
                        Farms: {user.ownedFarmIds.length + user.assignedFarmIds.length > 0
                          ? Array.from(new Set([...user.ownedFarmIds, ...user.assignedFarmIds])).join(', ')
                          : 'Platform / Non-farm'}
                      </Caption1>
                    </td>
                    <td>
                      {user.approvedRoleIds.length > 0
                        ? user.approvedRoleIds.map((r) => ROLE_DEFINITIONS[r].name).join(', ')
                        : user.requestedRoleId
                          ? `Requested: ${ROLE_DEFINITIONS[user.requestedRoleId].name}`
                          : 'None'}
                    </td>
                    <td>{user.createdAt}</td>
                    <td>
                      <span
                        className={`gov-status-pill ${
                          user.status === 'active'
                            ? 'gov-status-pill--active'
                            : user.status === 'pending_approval'
                              ? 'gov-status-pill--waiting'
                              : 'gov-status-pill--danger'
                        }`}
                      >
                        <span className="gov-status-dot" />
                        {user.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {user.status === 'pending_approval' ? (
                          <Button
                            size="small"
                            appearance="primary"
                            icon={<CheckmarkRegular />}
                            onClick={() => setFeedback(approveUserAccount(user.userId, user.requestedRoleId ?? 'farmer'))}
                          >
                            Approve
                          </Button>
                        ) : null}
                        <Button size="small" appearance="secondary" onClick={() => openRoleEditor(user)}>
                          Roles
                        </Button>
                        <Button size="small" appearance="outline" onClick={() => openScopeEditor(user)}>
                          Scope
                        </Button>
                        {user.status === 'active' && user.userId !== actor?.userId ? (
                          <Button
                            size="small"
                            appearance="subtle"
                            icon={<DismissRegular />}
                            onClick={() => setFeedback(updateUserStatus(user.userId, 'suspended'))}
                          >
                            Suspend
                          </Button>
                        ) : null}
                        {(user.status === 'suspended' || user.status === 'revoked') ? (
                          <Button
                            size="small"
                            appearance="primary"
                            onClick={() => setFeedback(updateUserStatus(user.userId, 'active'))}
                          >
                            Reactivate
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* 2. ROLE MANAGEMENT (exact AdminOs screenshot layout in FLOCKORA emerald colors) */}
        {activeTab === 'roles' ? (
          <div className="gov-table-scroll">
            <table className="gov-table" aria-label="Role management table">
              <thead>
                <tr>
                  <th style={{ width: 38 }}><span className="visually-hidden">Select</span></th>
                  <th>ROLE NAME</th>
                  <th>DESCRIPTION</th>
                  <th>USERS</th>
                  <th>CREATED AT</th>
                  <th>CURRENT STATUS</th>
                  <th>LINKED ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {roleRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <Checkbox
                        checked={selectedRowIds.includes(row.id)}
                        onChange={() => toggleRowSelection(row.id)}
                        aria-label={`Select ${row.name}`}
                      />
                    </td>
                    <td>
                      <div className="gov-role-cell">
                        <span className="gov-role-badge-icon">{roleIcon(row.roleId)}</span>
                        <div>
                          <strong>{row.name}</strong>
                          <br />
                          <Caption1>Scope: {row.scope}</Caption1>
                        </div>
                      </div>
                    </td>
                    <td style={{ maxWidth: 320 }}>{row.description}</td>
                    <td>
                      <div className="gov-avatar-stack" title={`${row.assignedUsers.length} assigned user(s)`}>
                        {row.assignedUsers.slice(0, 3).map((u, i) => (
                          <span
                            key={u.userId}
                            className={`gov-avatar-dot ${i === 1 ? 'gov-avatar-dot--alt' : i === 2 ? 'gov-avatar-dot--amber' : ''}`}
                          >
                            {initialsForName(u.fullName)}
                          </span>
                        ))}
                        <span className="gov-avatar-all">
                          {row.assignedUsers.length > 0 ? `+ All ${row.assignedUsers.length}` : '0'}
                        </span>
                      </div>
                    </td>
                    <td>{row.createdAt}</td>
                    <td>
                      <span
                        className={`gov-status-pill ${
                          row.status === 'Active'
                            ? 'gov-status-pill--active'
                            : row.status === 'Waiting'
                              ? 'gov-status-pill--waiting'
                              : 'gov-status-pill--danger'
                        }`}
                      >
                        <span className="gov-status-dot" />
                        {row.status}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <Button
                          size="small"
                          appearance="secondary"
                          onClick={() => {
                            setSelectedRoleMatrix(row.roleId);
                            switchTab('permissions');
                          }}
                        >
                          Permissions
                        </Button>
                        <Button
                          size="small"
                          appearance="subtle"
                          onClick={() => {
                            setSearchQuery(row.name.split(' ')[0] ?? '');
                            switchTab('users');
                          }}
                        >
                          Users
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* 3. PERMISSION MANAGEMENT (interactive View/Create/Edit/Approve/Delete controls) */}
        {activeTab === 'permissions' ? (
          <div style={{ padding: 20 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
              <Field label="Configure permissions for role" style={{ minWidth: 0, width: '100%', maxWidth: 340 }}>
                <Dropdown
                  value={ROLE_DEFINITIONS[selectedRoleMatrix].name}
                  selectedOptions={[selectedRoleMatrix]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue && d.optionValue in ROLE_DEFINITIONS) {
                      setSelectedRoleMatrix(d.optionValue as RoleId);
                    }
                  }}
                >
                  {(Object.keys(ROLE_DEFINITIONS) as RoleId[]).map((id) => (
                    <Option key={id} value={id} text={ROLE_DEFINITIONS[id].name}>
                      {ROLE_DEFINITIONS[id].name}
                    </Option>
                  ))}
                </Dropdown>
              </Field>
              <Button appearance="outline" onClick={() => setFeedback(resetPermissionOverrides())}>
                Reset Default Matrix
              </Button>
            </div>

            <div className="gov-table-scroll">
              <table className="gov-table gov-perm-matrix-table" aria-label="Role permission toggles">
                <thead>
                  <tr>
                    <th>RESOURCE DOMAIN</th>
                    <th>SCOPE</th>
                    {CORE_PERMISSION_VERBS.map((verb) => (
                      <th key={verb}>{verb.toUpperCase()}</th>
                    ))}
                    <th>OTHER VERBS</th>
                  </tr>
                </thead>
                <tbody>
                  {ALL_RESOURCES.filter((res) => !q || res.toLowerCase().includes(q)).map((resource) => {
                    const effective = getEffectiveRoleActions(selectedRoleMatrix, resource);
                    const scope = getRolePermissions(selectedRoleMatrix).find((g) => g.resource === resource)?.scope ?? ROLE_DEFINITIONS[selectedRoleMatrix].defaultScope;
                    const extra = effective.filter((a) => !CORE_PERMISSION_VERBS.includes(a));
                    const isLockedAdmin = selectedRoleMatrix === 'platform_super_admin' && resource === 'rbac_users_roles';
                    return (
                      <tr key={resource}>
                        <td><strong>{resource}</strong></td>
                        <td><Badge appearance="outline">{scope}</Badge></td>
                        {CORE_PERMISSION_VERBS.map((verb) => (
                          <td key={verb}>
                            <Checkbox
                              checked={effective.includes(verb)}
                              disabled={isLockedAdmin}
                              aria-label={`${ROLE_DEFINITIONS[selectedRoleMatrix].name} ${verb} ${resource}`}
                              onChange={(_, d) => setFeedback(toggleRolePermission(selectedRoleMatrix, resource, verb, d.checked === true))}
                            />
                          </td>
                        ))}
                        <td><Caption1>{extra.length ? extra.join(', ') : '—'}</Caption1></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Caption1 style={{ marginTop: 10, display: 'block' }}>
              Supported permission verbs: {ALL_PERMISSION_ACTIONS.join(', ')}. Changes enforce immediately via live authorization checks and record into Audit Logs.
            </Caption1>
          </div>
        ) : null}

        {/* 4. FARM & ORGANIZATION ACCESS */}
        {activeTab === 'farm-access' ? (
          <div style={{ padding: 20 }}>
            <MessageBar intent="info" style={{ marginBottom: 14 }}>
              <MessageBarBody>
                <MessageBarTitle>Anti-IDOR Farm &amp; Organization Scoping</MessageBarTitle>
                Restricting a user&apos;s owned/assigned farm IDs immediately limits access on Flocks, Houses, Vision Centre, and URL parameter inspection (`?farmId=...`).
              </MessageBarBody>
            </MessageBar>
            <div className="gov-table-scroll">
              <table className="gov-table" aria-label="Farm and organization access restrictions">
                <thead>
                  <tr>
                    <th>USER</th>
                    <th>ROLE</th>
                    <th>ORGANIZATION</th>
                    <th>OWNED FARMS</th>
                    <th>ASSIGNED FARMS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.userId}>
                      <td><strong>{user.fullName}</strong><br /><Caption1>{user.email}</Caption1></td>
                      <td>{ROLE_DEFINITIONS[user.activeRoleId].name}</td>
                      <td>{user.organizationName ?? 'None'}</td>
                      <td>{user.ownedFarmIds.length ? user.ownedFarmIds.join(', ') : '—'}</td>
                      <td>{user.assignedFarmIds.length ? user.assignedFarmIds.join(', ') : '—'}</td>
                      <td>
                        <Button size="small" appearance="primary" onClick={() => openScopeEditor(user)}>
                          Edit Farm / Org Scope
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* 5. AUDIT LOGS */}
        {activeTab === 'audit' ? (
          <div style={{ padding: 20 }}>
            <div className="audit-timeline">
              {filteredAudit.map((ev) => (
                <div className="audit-row" key={ev.id}>
                  <span className="audit-marker"><ShieldCheckmarkRegular /></span>
                  <div>
                    <strong>
                      {ev.action}{' '}
                      <span
                        className={`gov-status-pill ${
                          ev.decision === 'deny'
                            ? 'gov-status-pill--danger'
                            : ev.decision === 'allow'
                              ? 'gov-status-pill--active'
                              : 'gov-status-pill--waiting'
                        }`}
                      >
                        <span className="gov-status-dot" />
                        {ev.decision}
                      </span>
                    </strong>
                    <Caption1>{ev.actorName} ({ROLE_DEFINITIONS[ev.actorRoleId].name}) · Resource: {ev.resource} · {ev.detail}</Caption1>
                  </div>
                  <Caption1>{ev.occurredAt}</Caption1>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* 6. DATA PERMISSIONS (Farmer-controlled external sharing + linked to /traceability & /partners) */}
        {activeTab === 'data-permissions' ? (
          <div style={{ padding: 20, display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <Body1><strong>Farmer-Controlled External Data Sharing</strong></Body1>
                <Caption1>Approve, inspect duration bounds, or revoke external organizations&apos; access to farm production, health, and collateral data.</Caption1>
              </div>
              <div className="row-actions">
                <Button appearance="outline" icon={<ArrowRightRegular />} onClick={() => navigate('/traceability')}>
                  Open Farmer Consent Portal
                </Button>
                <Button appearance="outline" icon={<BuildingRegular />} onClick={() => navigate('/partners')}>
                  Institution Directory
                </Button>
              </div>
            </div>

            <div className="gov-table-scroll">
              <table className="gov-table" aria-label="External organization data permissions">
                <thead>
                  <tr>
                    <th>EXTERNAL ORGANIZATION</th>
                    <th>RECORD / DATA CATEGORIES</th>
                    <th>PURPOSE</th>
                    <th>DURATION / EXPIRY</th>
                    <th>STATUS</th>
                    <th>CONTROL</th>
                  </tr>
                </thead>
                <tbody>
                  {connect.accessRequests.map((req) => (
                    <tr key={req.id}>
                      <td><strong>{req.organizationName}</strong><br /><Caption1>{req.organizationCategory}</Caption1></td>
                      <td>{req.dataCategories.join(', ')}</td>
                      <td>{req.purpose}</td>
                      <td>{req.requestedDurationDays} days</td>
                      <td>
                        <span className={`gov-status-pill ${req.status === 'approved' ? 'gov-status-pill--active' : req.status === 'pending' ? 'gov-status-pill--waiting' : 'gov-status-pill--danger'}`}>
                          <span className="gov-status-dot" />
                          {req.status}
                        </span>
                      </td>
                      <td>
                        {req.status === 'pending' ? (
                          <div className="row-actions">
                            <Button
                              size="small"
                              appearance="primary"
                              onClick={() => {
                                const expiresAt = new Date(Date.now() + req.requestedDurationDays * 86400000).toISOString().slice(0, 10);
                                dispatch({
                                  type: 'decide-access-request',
                                  requestId: req.id,
                                  decision: 'approved',
                                  disclosure: {
                                    id: `disc-${Date.now()}`,
                                    record: req.dataCategories.join(', '),
                                    partner: req.organizationName,
                                    purpose: req.purpose,
                                    dataCategories: req.dataCategories,
                                    durationDays: req.requestedDurationDays,
                                    expiresAt,
                                    status: 'Purpose limited',
                                    createdAt: `Today · ${currentTimeLabel()}`,
                                  },
                                  decidedBy: actor?.fullName ?? 'Administrator',
                                  decidedAt: `Today · ${currentTimeLabel()}`,
                                  audit: makeAudit('Data permission granted', `${req.organizationName} · ${req.requestedDurationDays}d`),
                                });
                                setFeedback({ ok: true, message: `Granted time-limited access to ${req.organizationName} (${req.requestedDurationDays} days).` });
                              }}
                            >
                              Grant Access
                            </Button>
                            <Button
                              size="small"
                              appearance="subtle"
                              onClick={() => {
                                dispatch({
                                  type: 'decide-access-request',
                                  requestId: req.id,
                                  decision: 'rejected',
                                  decidedBy: actor?.fullName ?? 'Administrator',
                                  decidedAt: `Today · ${currentTimeLabel()}`,
                                  audit: makeAudit('Data permission denied', req.organizationName),
                                });
                                setFeedback({ ok: true, message: `Rejected external access request from ${req.organizationName}.` });
                              }}
                            >
                              Deny
                            </Button>
                          </div>
                        ) : <Caption1>Reviewed by {req.decidedBy ?? 'Farmer'}</Caption1>}
                      </td>
                    </tr>
                  ))}

                  {state.disclosures.map((disc) => (
                    <tr key={disc.id}>
                      <td><strong>{disc.partner}</strong></td>
                      <td>{disc.record}</td>
                      <td>{disc.purpose}</td>
                      <td>{disc.expiresAt ?? `${disc.durationDays ?? 30} days`}</td>
                      <td>
                        <span className={`gov-status-pill ${disc.status === 'Revoked' ? 'gov-status-pill--danger' : 'gov-status-pill--active'}`}>
                          <span className="gov-status-dot" />
                          {disc.status}
                        </span>
                      </td>
                      <td>
                        {disc.status !== 'Revoked' ? (
                          <Button
                            size="small"
                            appearance="secondary"
                            onClick={() => {
                              dispatch({
                                type: 'revoke-disclosure',
                                disclosureId: disc.id,
                                audit: makeAudit('Data permission revoked', `${disc.partner} · ${disc.record}`),
                              });
                              setFeedback({ ok: true, message: `Revoked data permission for ${disc.partner}.` });
                            }}
                          >
                            Revoke
                          </Button>
                        ) : <Caption1>Revoked</Caption1>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {/* SECURITY POSTURE */}
        {activeTab === 'security' ? (
          <div className="record-list" style={{ padding: 20 }}>
            <Body1>• <strong>Deny-by-default authorization:</strong> unauthenticated, pending, suspended, and revoked accounts are blocked from all protected routes and actions.</Body1>
            <Body1>• <strong>Anti-IDOR enforcement:</strong> cross-farm URL tampering (`?farmId=...`) is evaluated against owned/assigned farm IDs and returns `403 Access Restricted`.</Body1>
            <Body1>• <strong>Self-escalation protection:</strong> self-registered accounts cannot claim privileged roles and await admin approval.</Body1>
            <div className="gov-table-scroll" style={{ marginTop: 10 }}>
              <table className="gov-table" aria-label="Huawei Cloud service posture">
                <thead>
                  <tr>
                    <th>SERVICE</th>
                    <th>ROLE IN FLOCKORA</th>
                    <th>MODE</th>
                    <th>ENDPOINT / FALLBACK</th>
                  </tr>
                </thead>
                <tbody>
                  {getHuaweiServiceStatuses().map((svc) => (
                    <tr key={svc.id}>
                      <td><strong>{svc.name}</strong></td>
                      <td>{svc.roleInFlockora}</td>
                      <td><Badge appearance="tint" color={svc.configured ? 'success' : 'warning'}>{svc.modeLabel}</Badge></td>
                      <td><Caption1>{svc.endpointHint}</Caption1></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 12 }}>
              <Button appearance="secondary" onClick={() => { resetRbacDemo(); setFeedback({ ok: true, message: 'RBAC governance directory & custom overrides reset to defaults.' }); }}>
                Reset RBAC Demo Directory
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      {/* Dialog: Assign Multiple Roles */}
      <AppDialog
        open={editUser !== null}
        title={`Assign Roles · ${editUser?.fullName ?? ''}`}
        description="Select approved stakeholder roles. Changes log immediately to Audit Logs."
        onClose={() => setEditUser(null)}
        onConfirm={saveRoleAssignment}
        confirmLabel="Save Role Assignment"
        confirmDisabled={draftRoles.length === 0}
      >
        <div className="record-list" style={{ maxHeight: 340, overflowY: 'auto' }}>
          {(Object.keys(ROLE_DEFINITIONS) as RoleId[]).map((roleId) => (
            <Checkbox
              key={roleId}
              checked={draftRoles.includes(roleId)}
              onChange={(_, d) => toggleDraftRole(roleId, d.checked === true)}
              label={`${ROLE_DEFINITIONS[roleId].name} (${PORTAL_DEFINITIONS[ROLE_DEFINITIONS[roleId].portalId].title})`}
            />
          ))}
        </div>
      </AppDialog>

      {/* Dialog: Farm & Organization Access */}
      <AppDialog
        open={scopeUser !== null}
        title={`Farm & Organization Access · ${scopeUser?.fullName ?? ''}`}
        description="Restrict which organization and poultry farms this account is authorized to access."
        onClose={() => setScopeUser(null)}
        actions={null}
      >
        <form className="dialog-form" onSubmit={saveScopeAssignment}>
          <Field label="Assigned Organization" required>
            <Input value={scopeOrgName} onChange={(_, d) => setScopeOrgName(d.value)} list="org-suggestions" />
            <datalist id="org-suggestions">
              {KNOWN_ORGANIZATIONS.map((o) => <option key={o.id} value={o.name} />)}
            </datalist>
          </Field>
          <Field label="Owned Farm IDs">
            <div className="record-list">
              {KNOWN_FARMS.map((fid) => (
                <Checkbox
                  key={`own-${fid}`}
                  label={fid}
                  checked={scopeOwnedFarms.includes(fid)}
                  onChange={(_, d) => setScopeOwnedFarms((prev) => d.checked === true ? Array.from(new Set([...prev, fid])) : prev.filter((x) => x !== fid))}
                />
              ))}
            </div>
          </Field>
          <Field label="Assigned Farm IDs (Manager / Worker / Vet)">
            <div className="record-list">
              {KNOWN_FARMS.map((fid) => (
                <Checkbox
                  key={`assign-${fid}`}
                  label={fid}
                  checked={scopeAssignedFarms.includes(fid)}
                  onChange={(_, d) => setScopeAssignedFarms((prev) => d.checked === true ? Array.from(new Set([...prev, fid])) : prev.filter((x) => x !== fid))}
                />
              ))}
            </div>
          </Field>
          <div className="dialog-actions">
            <Button appearance="secondary" type="button" onClick={() => setScopeUser(null)}>Cancel</Button>
            <Button appearance="primary" type="submit">Save Farm &amp; Org Scope</Button>
          </div>
        </form>
      </AppDialog>

      {/* Dialog: Register Stakeholder User */}
      <AppDialog
        open={registerOpen}
        title="Register Stakeholder User"
        description="Add a user to the FLOCKORA directory. New accounts enter Pending Approval until activated."
        onClose={() => setRegisterOpen(false)}
        actions={null}
      >
        <form className="dialog-form" onSubmit={(e) => void handleRegisterUser(e)}>
          <Field label="Full name" required>
            <Input value={newName} onChange={(_, d) => setNewName(d.value)} placeholder="e.g. Sarah Namazzi" />
          </Field>
          <Field label="Email address" required>
            <Input type="email" value={newEmail} onChange={(_, d) => setNewEmail(d.value)} placeholder="name@organization.org" />
          </Field>
          <Field label="Organization / Farm name">
            <Input value={newOrg} onChange={(_, d) => setNewOrg(d.value)} />
          </Field>
          <Field label="Profile Photo (Optional)">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Avatar name={newName || 'New User'} image={newAvatar ? { src: newAvatar } : undefined} size={40} color="brand" />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void resizeProfilePhoto(file).then(setNewAvatar).catch(() => undefined);
                }}
              />
            </div>
          </Field>
          <Field label="Country">
            <Dropdown
              value={COUNTRY_OPTIONS.find((c) => c.code === newCountry)?.name ?? 'Uganda'}
              selectedOptions={[newCountry]}
              onOptionSelect={(_, d) => {
                if (isSupportedCountry(d.optionValue)) {
                  setNewCountry(d.optionValue);
                  const supported = getLanguagesForCountry(d.optionValue);
                  if (!supported.includes(newLang)) setNewLang(supported[0]!);
                }
              }}
            >
              {COUNTRY_OPTIONS.map((c) => (
                <Option key={c.code} value={c.code} text={c.name}>{c.name} ({c.languages.length} languages)</Option>
              ))}
            </Dropdown>
          </Field>
          <Field label={`Preferred Language (${getLanguagesForCountry(newCountry).map((l) => LANGUAGE_METADATA[l].label).join(', ')})`}>
            <Dropdown
              value={LANGUAGE_METADATA[newLang].label}
              selectedOptions={[newLang]}
              onOptionSelect={(_, d) => { if (isSupportedLanguage(d.optionValue)) setNewLang(d.optionValue); }}
            >
              {getLanguagesForCountry(newCountry).map((l) => (
                <Option key={l} value={l} text={LANGUAGE_METADATA[l].label}>{LANGUAGE_METADATA[l].label}</Option>
              ))}
            </Dropdown>
          </Field>
          <Field label="Requested Stakeholder Role">
            <Dropdown
              value={ROLE_DEFINITIONS[newRole].name}
              selectedOptions={[newRole]}
              onOptionSelect={(_, d) => { if (d.optionValue) setNewRole(d.optionValue as RoleId); }}
            >
              {(Object.keys(ROLE_DEFINITIONS) as RoleId[])
                .filter((id) => id !== 'platform_super_admin')
                .map((id) => (
                  <Option key={id} value={id} text={ROLE_DEFINITIONS[id].name}>
                    {ROLE_DEFINITIONS[id].name}
                  </Option>
                ))}
            </Dropdown>
          </Field>
          <Field label="Initial password (8+ chars)">
            <Input type="password" value={newPassword} onChange={(_, d) => setNewPassword(d.value)} />
          </Field>
          <Checkbox
            checked={autoApprove}
            onChange={(_, d) => setAutoApprove(d.checked === true)}
            label="Flag for immediate admin review in User Directory"
          />
          <div className="dialog-actions">
            <Button appearance="secondary" type="button" onClick={() => setRegisterOpen(false)}>Cancel</Button>
            <Button appearance="primary" type="submit">Register User</Button>
          </div>
        </form>
      </AppDialog>

      {/* Dialog: Create Custom Role Template */}
      <AppDialog
        open={createRoleOpen}
        title="Create Role Template"
        description="Define a role template mapped to FLOCKORA permissions and scope rules."
        onClose={() => setCreateRoleOpen(false)}
        actions={null}
      >
        <form className="dialog-form" onSubmit={handleCreateRole}>
          <Field label="Role Name" required>
            <Input value={customRoleName} onChange={(_, d) => setCustomRoleName(d.value)} placeholder="e.g. Regional Coop Auditor" />
          </Field>
          <Field label="Inherit Base Permissions From">
            <Dropdown
              value={ROLE_DEFINITIONS[customRoleBase].name}
              selectedOptions={[customRoleBase]}
              onOptionSelect={(_, d) => { if (d.optionValue) setCustomRoleBase(d.optionValue as RoleId); }}
            >
              {(Object.keys(ROLE_DEFINITIONS) as RoleId[]).map((id) => (
                <Option key={id} value={id} text={ROLE_DEFINITIONS[id].name}>
                  {ROLE_DEFINITIONS[id].name}
                </Option>
              ))}
            </Dropdown>
          </Field>
          <Field label="Role Description" required>
            <Textarea value={customRoleDesc} onChange={(_, d) => setCustomRoleDesc(d.value)} placeholder="Describe what farms, reports, or operations this role can access." />
          </Field>
          <div className="dialog-actions">
            <Button appearance="secondary" type="button" onClick={() => setCreateRoleOpen(false)}>Cancel</Button>
            <Button appearance="primary" type="submit">Create Role</Button>
          </div>
        </form>
      </AppDialog>
    </div>
  );
}
