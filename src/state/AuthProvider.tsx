import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import {
  ROLE_DEFINITIONS,
  authorize,
  canAssignRoles,
  canSwitchRole,
  getRolePermissions,
} from '../rbac/matrix';
import type {
  AccountStatus,
  ActorSession,
  AuthorizationContext,
  AuthorizationResult,
  PermissionAction,
  ResourceDomain,
  RoleId,
} from '../rbac/types';
import { computeSha256Hex } from '../cloud/huaweiAdapters';
import { getPortalForRole } from '../rbac/portals';
import {
  cloudAdminApprove,
  cloudAdminRoles,
  cloudAdminScope,
  cloudAdminStatus,
  cloudDemoSession,
  cloudLogin,
  cloudRecoverComplete,
  cloudRecoverRequest,
  cloudRegister,
  cloudSwitchRole,
  cloudUpdateProfilePhoto,
  fetchCloudDirectory,
  getStoredCloudToken,
  setStoredCloudToken,
  type CloudStorageStatus,
} from '../api/cloudAuthClient';
import { makeRecordId } from '../utils/records';

export interface DirectoryUser {
  userId: string;
  fullName: string;
  email: string;
  passwordHash?: string;
  recoveryCodeHash?: string;
  recoveryExpiresAt?: number;
  status: AccountStatus;
  approvedRoleIds: RoleId[];
  requestedRoleId?: RoleId;
  activeRoleId: RoleId;
  organizationId?: string;
  organizationName?: string;
  ownedFarmIds: string[];
  assignedFarmIds: string[];
  avatarDataUrl?: string;
  country?: string;
  preferredLanguage?: string;
  createdAt: string;
}

export interface SecurityAuditEvent {
  id: string;
  actorUserId: string;
  actorName: string;
  actorRoleId: RoleId;
  action: string;
  resource: string;
  decision: 'allow' | 'deny' | 'info';
  detail: string;
  occurredAt: string;
}

export type PermissionOverrideMap = Partial<Record<RoleId, Partial<Record<ResourceDomain, PermissionAction[]>>>>;

export interface CustomRoleRecord {
  id: string;
  name: string;
  baseRoleId: RoleId;
  description: string;
  status: 'Active' | 'Waiting' | 'Suspended';
  createdAt: string;
}

interface StoredRbacState {
  currentUserId: string | null;
  users: DirectoryUser[];
  securityAudit: SecurityAuditEvent[];
  permissionOverrides?: PermissionOverrideMap;
  customRoles?: CustomRoleRecord[];
}

const STORAGE_KEY = 'flockora-rbac-v1';

const SEED_USERS: DirectoryUser[] = [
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

const SEED_AUDIT: SecurityAuditEvent[] = [
  {
    id: 'sec-audit-1',
    actorUserId: 'user-admin-1',
    actorName: 'FLOCKORA Platform Admin',
    actorRoleId: 'platform_super_admin',
    action: 'RBAC policy initialized',
    resource: 'rbac_users_roles',
    decision: 'info',
    detail: '15 stakeholder roles and 12 portal boundaries loaded (local RBAC demo session).',
    occurredAt: 'Today · 08:00',
  },
];

function createSeedRbacState(): StoredRbacState {
  return {
    currentUserId: 'user-farmer-samuel',
    users: structuredClone(SEED_USERS),
    securityAudit: structuredClone(SEED_AUDIT),
    permissionOverrides: {},
    customRoles: [],
  };
}

function loadRbacState(): StoredRbacState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createSeedRbacState();
    const parsed = JSON.parse(raw) as Partial<StoredRbacState>;
    if (Array.isArray(parsed.users) && Array.isArray(parsed.securityAudit)) {
      const migratedUsers = parsed.users.map((u) =>
        u.userId === 'user-farmer-joseph' || u.email === 'joseph@kawempefarm.demo'
          ? {
              ...u,
              userId: 'user-farmer-samuel',
              fullName: u.fullName === 'Joseph Mukasa' ? 'Samuel Wasswa' : u.fullName,
              email: u.email === 'joseph@kawempefarm.demo' ? 'samuel@kawempefarm.demo' : u.email,
            }
          : u,
      );
      const nextCurrentId =
        parsed.currentUserId === 'user-farmer-joseph'
          ? 'user-farmer-samuel'
          : typeof parsed.currentUserId === 'string' || parsed.currentUserId === null
            ? parsed.currentUserId
            : 'user-farmer-samuel';
      return {
        currentUserId: nextCurrentId,
        users: migratedUsers,
        securityAudit: parsed.securityAudit,
        permissionOverrides: parsed.permissionOverrides ?? {},
        customRoles: Array.isArray(parsed.customRoles) ? parsed.customRoles : [],
      };
    }
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  return createSeedRbacState();
}

function toActorSession(user: DirectoryUser | null): ActorSession | null {
  if (!user) return null;
  return {
    userId: user.userId,
    fullName: user.fullName,
    email: user.email,
    status: user.status,
    approvedRoleIds: user.approvedRoleIds,
    activeRoleId: user.activeRoleId,
    organizationId: user.organizationId,
    organizationName: user.organizationName,
    ownedFarmIds: user.ownedFarmIds,
    assignedFarmIds: user.assignedFarmIds,
    avatarDataUrl: user.avatarDataUrl,
    country: user.country,
    preferredLanguage: user.preferredLanguage,
    sessionSource: 'local-rbac-demo',
  };
}

function nowLabel(): string {
  return `Today · ${new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date())}`;
}

export interface RegisterRequest {
  fullName: string;
  email: string;
  password?: string;
  requestedRoleId: RoleId;
  organizationName?: string;
  country?: string;
  preferredLanguage?: string;
  avatarDataUrl?: string;
}

export interface ActionOutcome {
  ok: boolean;
  message: string;
  demoCode?: string;
  homeRoute?: string;
}

interface AuthContextValue {
  actor: ActorSession | null;
  users: DirectoryUser[];
  securityAudit: SecurityAuditEvent[];
  permissionOverrides: PermissionOverrideMap;
  customRoles: CustomRoleRecord[];
  cloudSyncStatus: CloudStorageStatus;
  refreshCloudDirectory: (tokenOverride?: string | null) => Promise<void>;
  can: (action: PermissionAction, resource: ResourceDomain, context?: AuthorizationContext) => AuthorizationResult;
  getEffectiveRoleActions: (roleId: RoleId, resource: ResourceDomain) => PermissionAction[];
  signInAsDemoUser: (userId: string) => ActionOutcome;
  signInWithCredentials: (email: string, password: string) => Promise<ActionOutcome>;
  requestAccountRecovery: (email: string) => Promise<ActionOutcome>;
  completeAccountRecovery: (email: string, code: string, newPassword: string) => Promise<ActionOutcome>;
  signOut: () => void;
  switchRole: (roleId: RoleId) => ActionOutcome;
  registerAccount: (input: RegisterRequest) => Promise<ActionOutcome>;
  approveUserAccount: (targetUserId: string, roleId: RoleId) => ActionOutcome;
  updateUserStatus: (targetUserId: string, status: AccountStatus) => ActionOutcome;
  assignUserRoles: (targetUserId: string, roleIds: RoleId[]) => ActionOutcome;
  assignUserFarmScope: (
    targetUserId: string,
    organizationId: string | undefined,
    organizationName: string | undefined,
    ownedFarmIds: string[],
    assignedFarmIds: string[],
  ) => ActionOutcome;
  toggleRolePermission: (roleId: RoleId, resource: ResourceDomain, action: PermissionAction, enabled: boolean) => ActionOutcome;
  resetPermissionOverrides: () => ActionOutcome;
  createCustomRole: (name: string, baseRoleId: RoleId, description: string) => ActionOutcome;
  updateCurrentProfilePhoto: (avatarDataUrl: string | undefined) => ActionOutcome;
  recordAuditEvent: (action: string, resource: string, decision: 'allow' | 'deny' | 'info', detail: string) => void;
  resetRbacDemo: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [rbacState, setRbacState] = useState<StoredRbacState>(loadRbacState);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudStorageStatus>({
    checked: false,
    reachable: false,
    persistent: false,
    storageMode: 'offline-local',
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rbacState));
  }, [rbacState]);

  const currentUser = useMemo(
    () => rbacState.users.find((user) => user.userId === rbacState.currentUserId) ?? null,
    [rbacState.users, rbacState.currentUserId],
  );

  const actor = useMemo(() => toActorSession(currentUser), [currentUser]);

  const refreshCloudDirectory = useCallback(async (tokenOverride?: string | null) => {
    const token = tokenOverride !== undefined ? tokenOverride : getStoredCloudToken();
    const res = await fetchCloudDirectory(token);
    if (!res.reachable || !res.data?.ok) {
      setCloudSyncStatus({
        checked: true,
        reachable: false,
        persistent: false,
        storageMode: 'offline-local',
      });
      return;
    }

    setCloudSyncStatus({
      checked: true,
      reachable: true,
      persistent: Boolean(res.data.persistent),
      storageMode: res.data.storageMode ?? 'ephemeral-memory',
      userCount: res.data.users?.length,
    });

    const cloudUsers = res.data.users ?? [];
    const currentCloudUser = res.data.currentUser;
    const cloudAudit = res.data.securityAudit;
    const cloudOverrides = res.data.permissionOverrides;
    const cloudCustomRoles = res.data.customRoles;

    if (cloudUsers.length > 0 || currentCloudUser) {
      setRbacState((prev) => {
        const mergedByEmail = new Map<string, DirectoryUser>();
        for (const u of prev.users) {
          mergedByEmail.set(u.email.toLowerCase(), u);
        }
        for (const cu of cloudUsers) {
          const existing = mergedByEmail.get(cu.email.toLowerCase());
          mergedByEmail.set(cu.email.toLowerCase(), {
            ...existing,
            ...cu,
            email: cu.email.includes('***') && existing ? existing.email : cu.email,
            passwordHash: existing?.passwordHash,
            recoveryCodeHash: existing?.recoveryCodeHash,
            recoveryExpiresAt: existing?.recoveryExpiresAt,
          });
        }
        if (currentCloudUser) {
          const existing = mergedByEmail.get(currentCloudUser.email.toLowerCase());
          mergedByEmail.set(currentCloudUser.email.toLowerCase(), {
            ...existing,
            ...currentCloudUser,
            passwordHash: existing?.passwordHash,
          });
        }
        return {
          ...prev,
          users: Array.from(mergedByEmail.values()),
          securityAudit: Array.isArray(cloudAudit) && cloudAudit.length > 0 ? cloudAudit : prev.securityAudit,
          permissionOverrides: cloudOverrides && Object.keys(cloudOverrides).length > 0
            ? cloudOverrides
            : prev.permissionOverrides,
          customRoles: Array.isArray(cloudCustomRoles) && cloudCustomRoles.length > 0
            ? cloudCustomRoles
            : prev.customRoles,
        };
      });
    }
  }, []);

  useEffect(() => {
    void refreshCloudDirectory();
  }, [refreshCloudDirectory]);

  useEffect(() => {
    if (actor?.activeRoleId === 'platform_super_admin') {
      void refreshCloudDirectory();
    }
  }, [actor?.activeRoleId, refreshCloudDirectory]);

  const appendAudit = useCallback(
    (
      list: SecurityAuditEvent[],
      who: ActorSession | null,
      action: string,
      resource: string,
      decision: 'allow' | 'deny' | 'info',
      detail: string,
    ): SecurityAuditEvent[] => [
      {
        id: makeRecordId('sec'),
        actorUserId: who?.userId ?? 'anonymous',
        actorName: who?.fullName ?? 'Unauthenticated visitor',
        actorRoleId: who?.activeRoleId ?? 'farmer',
        action,
        resource,
        decision,
        detail,
        occurredAt: nowLabel(),
      },
      ...list.slice(0, 99),
    ],
    [],
  );

  const getEffectiveRoleActions = useCallback(
    (roleId: RoleId, resource: ResourceDomain): PermissionAction[] => {
      const overrideList = rbacState.permissionOverrides?.[roleId]?.[resource];
      if (overrideList) return overrideList;
      return getRolePermissions(roleId).find((g) => g.resource === resource)?.actions ?? [];
    },
    [rbacState.permissionOverrides],
  );

  const can = useCallback(
    (action: PermissionAction, resource: ResourceDomain, context?: AuthorizationContext): AuthorizationResult => {
      const base = authorize(actor, action, resource, context);
      if (!actor || actor.status !== 'active') return base;
      const roleOverrides = rbacState.permissionOverrides?.[actor.activeRoleId];
      const overrideActions = roleOverrides?.[resource];
      if (!overrideActions) return base;
      // Preserve super-admin lock on governance so admin cannot lock out RBAC
      if (actor.activeRoleId === 'platform_super_admin' && resource === 'rbac_users_roles') return base;
      if (!overrideActions.includes(action)) {
        return {
          allowed: false,
          reason: `Custom permission policy disabled "${action}" on ${resource} for ${ROLE_DEFINITIONS[actor.activeRoleId].name}.`,
          matchedScope: ROLE_DEFINITIONS[actor.activeRoleId].defaultScope,
        };
      }
      if (!base.allowed && base.reason.includes('does not include')) {
        return {
          allowed: true,
          reason: `Permitted via customized role policy (${ROLE_DEFINITIONS[actor.activeRoleId].name}).`,
          matchedScope: ROLE_DEFINITIONS[actor.activeRoleId].defaultScope,
        };
      }
      return base;
    },
    [actor, rbacState.permissionOverrides],
  );

  const recordAuditEvent = useCallback(
    (action: string, resource: string, decision: 'allow' | 'deny' | 'info', detail: string) => {
      setRbacState((prev) => ({
        ...prev,
        securityAudit: appendAudit(prev.securityAudit, actor, action, resource, decision, detail),
      }));
    },
    [actor, appendAudit],
  );

  const signInAsDemoUser = useCallback(
    (userId: string): ActionOutcome => {
      const target = rbacState.users.find((u) => u.userId === userId);
      if (!target) return { ok: false, message: 'Account not found.' };
      if (target.status !== 'active') {
        setRbacState((prev) => ({
          ...prev,
          securityAudit: appendAudit(
            prev.securityAudit,
            toActorSession(target),
            'Sign-in blocked',
            'auth',
            'deny',
            `${target.email} is ${target.status} and cannot start a session.`,
          ),
        }));
        return { ok: false, message: `Account "${target.fullName}" is ${target.status.replace('_', ' ')} and requires Administrator activation.` };
      }
      const nextActor = toActorSession(target);
      setRbacState((prev) => ({
        ...prev,
        currentUserId: target.userId,
        securityAudit: appendAudit(
          prev.securityAudit,
          nextActor,
          'Demo session switched',
          'auth',
          'allow',
          `Signed in as ${target.fullName} (${ROLE_DEFINITIONS[target.activeRoleId].name}).`,
        ),
      }));
      void cloudDemoSession(target.userId).then((res) => {
        if (res.reachable && res.data?.ok && res.data.token) {
          setStoredCloudToken(res.data.token);
          void refreshCloudDirectory(res.data.token);
        }
      });
      return {
        ok: true,
        message: `Signed in as ${target.fullName}.`,
        homeRoute: getPortalForRole(target.activeRoleId).homeRoute,
      };
    },
    [rbacState.users, appendAudit, refreshCloudDirectory],
  );

  const signInWithCredentials = useCallback(
    async (email: string, password: string): Promise<ActionOutcome> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !password) {
        return { ok: false, message: 'Enter both email address and password.' };
      }

      const cloudRes = await cloudLogin(normalized, password);
      if (cloudRes.reachable) {
        if (!cloudRes.data?.ok || !cloudRes.data.user) {
          return { ok: false, message: cloudRes.data?.message || 'Sign in failed.' };
        }
        const serverUser = cloudRes.data.user;
        setStoredCloudToken(cloudRes.data.token ?? null);
        setCloudSyncStatus((prev) => ({
          ...prev,
          checked: true,
          reachable: true,
          persistent: Boolean(cloudRes.data?.persistent ?? prev.persistent),
          storageMode: cloudRes.data?.storageMode ?? prev.storageMode,
        }));
        setRbacState((prev) => {
          const exists = prev.users.some(
            (u) => u.userId === serverUser.userId || u.email.toLowerCase() === serverUser.email.toLowerCase(),
          );
          const nextUsers = exists
            ? prev.users.map((u) =>
                u.userId === serverUser.userId || u.email.toLowerCase() === serverUser.email.toLowerCase()
                  ? { ...u, ...serverUser }
                  : u,
              )
            : [serverUser, ...prev.users];
          return {
            ...prev,
            currentUserId: serverUser.userId,
            users: nextUsers,
            securityAudit: appendAudit(
              prev.securityAudit,
              toActorSession(serverUser),
              'User signed in (cloud)',
              'auth',
              'allow',
              `Authenticated ${serverUser.email} (${ROLE_DEFINITIONS[serverUser.activeRoleId].name}).`,
            ),
          };
        });
        void refreshCloudDirectory(cloudRes.data.token ?? null);
        return {
          ok: true,
          message: cloudRes.data.message || `Welcome back, ${serverUser.fullName}.`,
          homeRoute: getPortalForRole(serverUser.activeRoleId).homeRoute,
        };
      }

      const target = rbacState.users.find((u) => u.email.toLowerCase() === normalized);
      if (!target) {
        return { ok: false, message: 'No account found for that email address.' };
      }
      if (target.status !== 'active') {
        setRbacState((prev) => ({
          ...prev,
          securityAudit: appendAudit(
            prev.securityAudit,
            toActorSession(target),
            'Login blocked (inactive account)',
            'auth',
            'deny',
            `${target.email} status is ${target.status}.`,
          ),
        }));
        return {
          ok: false,
          message: `Account "${target.fullName}" is ${target.status.replace('_', ' ')} and requires Administrator approval.`,
        };
      }
      // Verify salted SHA-256 password hash if set; demo seed profiles accept 'flockora-demo' until changed via recovery
      const expectedHash = target.passwordHash;
      if (expectedHash) {
        const [salt, digest] = expectedHash.split(':');
        const computed = await computeSha256Hex(`${salt}:${password}`);
        if (computed !== digest) {
          setRbacState((prev) => ({
            ...prev,
            securityAudit: appendAudit(prev.securityAudit, toActorSession(target), 'Failed login attempt', 'auth', 'deny', `Invalid password for ${normalized}.`),
          }));
          return { ok: false, message: 'Incorrect password. Use Account Recovery if you forgot it.' };
        }
      } else if (password !== 'flockora-demo') {
        return { ok: false, message: 'Incorrect password for demo profile (or use Quick Demo Switcher / Account Recovery).' };
      }

      const nextActor = toActorSession(target);
      setRbacState((prev) => ({
        ...prev,
        currentUserId: target.userId,
        securityAudit: appendAudit(
          prev.securityAudit,
          nextActor,
          'User signed in',
          'auth',
          'allow',
          `Authenticated ${target.email} (${ROLE_DEFINITIONS[target.activeRoleId].name}).`,
        ),
      }));
      return {
        ok: true,
        message: `Welcome back, ${target.fullName}.`,
        homeRoute: getPortalForRole(target.activeRoleId).homeRoute,
      };
    },
    [rbacState.users, appendAudit, refreshCloudDirectory],
  );

  const requestAccountRecovery = useCallback(
    async (email: string): Promise<ActionOutcome> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !normalized.includes('@')) {
        return { ok: false, message: 'Enter a valid email address.' };
      }
      const cloudRes = await cloudRecoverRequest(normalized);
      if (cloudRes.reachable) {
        if (!cloudRes.data?.ok) {
          return { ok: false, message: cloudRes.data?.message || 'Unable to start account recovery.' };
        }
        return {
          ok: true,
          demoCode: cloudRes.data.demoCode,
          message: cloudRes.data.message || 'Recovery code generated.',
        };
      }
      const target = rbacState.users.find((u) => u.email.toLowerCase() === normalized);
      if (!target) {
        return { ok: false, message: 'No registered account found with that email.' };
      }
      if (target.status === 'suspended' || target.status === 'revoked') {
        return { ok: false, message: `Account is ${target.status}. Contact Platform Administrator to reactivate.` };
      }
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const codeHash = await computeSha256Hex(`${target.userId}:${code}`);
      const expiresAt = Date.now() + 15 * 60 * 1000;
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.userId === target.userId
            ? { ...u, recoveryCodeHash: codeHash, recoveryExpiresAt: expiresAt }
            : u,
        ),
        securityAudit: appendAudit(
          prev.securityAudit,
          toActorSession(target),
          'Account recovery code issued',
          'auth',
          'info',
          `Issued time-limited recovery code for ${normalized} (local demo fallback).`,
        ),
      }));
      return {
        ok: true,
        demoCode: code,
        message: `Local demonstration recovery code generated (valid 15 min). Enter code ${code} below to reset your password.`,
      };
    },
    [rbacState.users, appendAudit],
  );

  const completeAccountRecovery = useCallback(
    async (email: string, code: string, newPassword: string): Promise<ActionOutcome> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !code.trim() || newPassword.length < 8) {
        return { ok: false, message: 'Provide email, 6-digit recovery code, and a new password (8+ characters).' };
      }
      const cloudRes = await cloudRecoverComplete(normalized, code.trim(), newPassword);
      if (cloudRes.reachable) {
        if (!cloudRes.data?.ok) {
          return { ok: false, message: cloudRes.data?.message || 'Password recovery failed.' };
        }
        return {
          ok: true,
          message: cloudRes.data.message || 'Password updated. You can now sign in with your new password.',
        };
      }
      const target = rbacState.users.find((u) => u.email.toLowerCase() === normalized);
      if (!target || !target.recoveryCodeHash || !target.recoveryExpiresAt) {
        return { ok: false, message: 'No active recovery request found for this email.' };
      }
      if (Date.now() > target.recoveryExpiresAt) {
        return { ok: false, message: 'Recovery code expired. Request a new code.' };
      }
      const providedHash = await computeSha256Hex(`${target.userId}:${code.trim()}`);
      if (providedHash !== target.recoveryCodeHash) {
        setRbacState((prev) => ({
          ...prev,
          securityAudit: appendAudit(prev.securityAudit, toActorSession(target), 'Recovery verification failed', 'auth', 'deny', `Invalid recovery code for ${normalized}.`),
        }));
        return { ok: false, message: 'Invalid recovery code.' };
      }
      const salt = makeRecordId('salt');
      const digest = await computeSha256Hex(`${salt}:${newPassword}`);
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.userId === target.userId
            ? { ...u, passwordHash: `${salt}:${digest}`, recoveryCodeHash: undefined, recoveryExpiresAt: undefined }
            : u,
        ),
        securityAudit: appendAudit(
          prev.securityAudit,
          toActorSession(target),
          'Account password recovered',
          'auth',
          'allow',
          `Password updated via verified recovery code for ${normalized}.`,
        ),
      }));
      return { ok: true, message: 'Password updated. You can now sign in with your new password.' };
    },
    [rbacState.users, appendAudit],
  );

  const signOut = useCallback(() => {
    setStoredCloudToken(null);
    setRbacState((prev) => ({
      ...prev,
      currentUserId: null,
      securityAudit: appendAudit(prev.securityAudit, actor, 'Signed out', 'auth', 'info', 'Session ended.'),
    }));
  }, [actor, appendAudit]);

  const switchRole = useCallback(
    (roleId: RoleId): ActionOutcome => {
      if (!actor) return { ok: false, message: 'Sign in first.' };
      if (!canSwitchRole(actor, roleId)) {
        setRbacState((prev) => ({
          ...prev,
          securityAudit: appendAudit(
            prev.securityAudit,
            actor,
            'Unauthorized role switch blocked',
            'rbac_users_roles',
            'deny',
            `Attempted switch to unapproved role ${roleId}.`,
          ),
        }));
        return { ok: false, message: `Role "${ROLE_DEFINITIONS[roleId].name}" is not approved for this account.` };
      }
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.userId === actor.userId ? { ...u, activeRoleId: roleId } : u)),
        securityAudit: appendAudit(
          prev.securityAudit,
          actor,
          'Active role switched',
          'auth',
          'allow',
          `Switched role context to ${ROLE_DEFINITIONS[roleId].name}.`,
        ),
      }));
      const token = getStoredCloudToken();
      if (token) {
        void cloudSwitchRole(roleId, token).then((res) => {
          if (res.reachable && res.data?.ok && res.data.token) {
            setStoredCloudToken(res.data.token);
          }
        });
      }
      return { ok: true, message: `Active role changed to ${ROLE_DEFINITIONS[roleId].name}.` };
    },
    [actor, appendAudit],
  );

  const registerAccount = useCallback(
    async (input: RegisterRequest): Promise<ActionOutcome> => {
      const fullName = input.fullName.trim();
      const email = input.email.trim().toLowerCase();
      if (!fullName || !email || !email.includes('@')) {
        return { ok: false, message: 'Enter a valid full name and email address.' };
      }
      if (input.password !== undefined && input.password.length < 8) {
        return { ok: false, message: 'Password must be at least 8 characters long.' };
      }
      if (input.requestedRoleId === 'platform_super_admin') {
        setRbacState((prev) => ({
          ...prev,
          securityAudit: appendAudit(
            prev.securityAudit,
            actor,
            'Self-escalation blocked',
            'rbac_users_roles',
            'deny',
            `Blocked registration attempting to self-assign platform_super_admin (${email}).`,
          ),
        }));
        return { ok: false, message: 'Platform Super Administrator cannot be requested during self-registration.' };
      }

      const cloudRes = await cloudRegister(input);
      if (cloudRes.reachable) {
        if (!cloudRes.data?.ok || !cloudRes.data.user) {
          return { ok: false, message: cloudRes.data?.message || 'Registration failed.' };
        }
        const registeredUser = cloudRes.data.user;
        const autoActivated = registeredUser.status === 'active';
        if (autoActivated && cloudRes.data.token) {
          setStoredCloudToken(cloudRes.data.token);
        }
        setCloudSyncStatus((prev) => ({
          ...prev,
          checked: true,
          reachable: true,
          persistent: Boolean(cloudRes.data?.persistent ?? prev.persistent),
          storageMode: cloudRes.data?.storageMode ?? prev.storageMode,
        }));
        setRbacState((prev) => ({
          ...prev,
          currentUserId: autoActivated ? registeredUser.userId : prev.currentUserId,
          users: [registeredUser, ...prev.users.filter((u) => u.email.toLowerCase() !== registeredUser.email.toLowerCase())],
          securityAudit: appendAudit(
            prev.securityAudit,
            autoActivated ? toActorSession(registeredUser) : actor,
            autoActivated
              ? 'Farmer self-registration auto-activated'
              : 'Cloud registration submitted (pending approval)',
            'rbac_users_roles',
            autoActivated ? 'allow' : 'info',
            autoActivated
              ? `${fullName} (${email}) activated immediately as Farmer.`
              : `${fullName} (${email}) requested role ${ROLE_DEFINITIONS[input.requestedRoleId].name}.`,
          ),
        }));
        if (autoActivated && cloudRes.data.token) {
          void refreshCloudDirectory(cloudRes.data.token);
        }
        return {
          ok: true,
          message:
            cloudRes.data.message ||
            (autoActivated
              ? 'Farmer account created and activated! Welcome to FLOCKORA.'
              : 'Registration saved to FLOCKORA Cloud. An Administrator must approve your role before portal access is enabled across devices.'),
          homeRoute: autoActivated ? getPortalForRole(registeredUser.activeRoleId).homeRoute : undefined,
        };
      }

      if (rbacState.users.some((u) => u.email.toLowerCase() === email)) {
        return { ok: false, message: 'An account with this email already exists.' };
      }
      let passwordHash: string | undefined;
      if (input.password) {
        const salt = makeRecordId('salt');
        const digest = await computeSha256Hex(`${salt}:${input.password}`);
        passwordHash = `${salt}:${digest}`;
      }
      const isFarmerSelfRegistration = input.requestedRoleId === 'farmer';
      const newUser: DirectoryUser = {
        userId: makeRecordId('user'),
        fullName,
        email,
        passwordHash,
        status: isFarmerSelfRegistration ? 'active' : 'pending_approval',
        approvedRoleIds: isFarmerSelfRegistration ? ['farmer'] : [],
        requestedRoleId: input.requestedRoleId,
        activeRoleId: input.requestedRoleId,
        organizationName: input.organizationName?.trim() || undefined,
        avatarDataUrl: input.avatarDataUrl,
        country: input.country,
        preferredLanguage: input.preferredLanguage,
        ownedFarmIds: isFarmerSelfRegistration ? ['farm-kawempe-1'] : [],
        assignedFarmIds: isFarmerSelfRegistration ? ['farm-kawempe-1'] : [],
        createdAt: new Date().toISOString().slice(0, 10),
      };
      setRbacState((prev) => ({
        ...prev,
        currentUserId: isFarmerSelfRegistration ? newUser.userId : prev.currentUserId,
        users: [newUser, ...prev.users],
        securityAudit: appendAudit(
          prev.securityAudit,
          isFarmerSelfRegistration ? toActorSession(newUser) : actor,
          isFarmerSelfRegistration
            ? 'Farmer self-registration auto-activated'
            : 'Registration submitted (pending approval)',
          'rbac_users_roles',
          isFarmerSelfRegistration ? 'allow' : 'info',
          isFarmerSelfRegistration
            ? `${fullName} (${email}) activated immediately as Farmer.`
            : `${fullName} (${email}) requested role ${ROLE_DEFINITIONS[input.requestedRoleId].name}.`,
        ),
      }));
      return {
        ok: true,
        message: isFarmerSelfRegistration
          ? 'Farmer account created and activated immediately. Welcome to FLOCKORA!'
          : 'Registration submitted. An Administrator must approve your role before portal access is enabled.',
        homeRoute: isFarmerSelfRegistration ? getPortalForRole('farmer').homeRoute : undefined,
      };
    },
    [rbacState.users, actor, appendAudit, refreshCloudDirectory],
  );

  const approveUserAccount = useCallback(
    (targetUserId: string, roleId: RoleId): ActionOutcome => {
      if (!canAssignRoles(actor)) {
        setRbacState((prev) => ({
          ...prev,
          securityAudit: appendAudit(prev.securityAudit, actor, 'Unauthorized approval blocked', 'rbac_users_roles', 'deny', `Blocked approval of ${targetUserId}.`),
        }));
        return { ok: false, message: 'Forbidden: Administrator role required to approve accounts.' };
      }
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.userId !== targetUserId) return u;
          const nextRoles = Array.from(new Set([...u.approvedRoleIds, roleId]));
          const needsOrg = ROLE_DEFINITIONS[roleId].defaultScope === 'own_org' && !u.organizationId;
          const needsFarm = (roleId === 'farmer' || roleId === 'farm_manager' || roleId === 'farm_worker') && u.ownedFarmIds.length === 0 && u.assignedFarmIds.length === 0;
          return {
            ...u,
            status: 'active',
            approvedRoleIds: nextRoles,
            activeRoleId: roleId,
            organizationId: needsOrg ? makeRecordId('org') : u.organizationId,
            ownedFarmIds: roleId === 'farmer' && u.ownedFarmIds.length === 0 ? ['farm-kawempe-1'] : u.ownedFarmIds,
            assignedFarmIds: needsFarm ? ['farm-kawempe-1'] : u.assignedFarmIds,
          };
        }),
        securityAudit: appendAudit(
          prev.securityAudit,
          actor,
          'Account approved',
          'rbac_users_roles',
          'allow',
          `Approved ${targetUserId} with role ${ROLE_DEFINITIONS[roleId].name}.`,
        ),
      }));
      const token = getStoredCloudToken();
      if (token) {
        void cloudAdminApprove(targetUserId, roleId, token).then((res) => {
          if (res.reachable && res.data?.ok) {
            void refreshCloudDirectory(token);
          }
        });
      }
      return { ok: true, message: `Approved account with ${ROLE_DEFINITIONS[roleId].name}.` };
    },
    [actor, appendAudit, refreshCloudDirectory],
  );

  const updateUserStatus = useCallback(
    (targetUserId: string, status: AccountStatus): ActionOutcome => {
      if (!canAssignRoles(actor)) {
        return { ok: false, message: 'Forbidden: Administrator role required.' };
      }
      if (actor?.userId === targetUserId && status !== 'active') {
        return { ok: false, message: 'Administrators cannot suspend or revoke their own active session.' };
      }
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.userId === targetUserId ? { ...u, status } : u)),
        securityAudit: appendAudit(
          prev.securityAudit,
          actor,
          `Account status set to ${status}`,
          'rbac_users_roles',
          'allow',
          `Updated user ${targetUserId} status to ${status}.`,
        ),
      }));
      const token = getStoredCloudToken();
      if (token) {
        void cloudAdminStatus(targetUserId, status, token);
      }
      return { ok: true, message: `Account status updated to ${status}.` };
    },
    [actor, appendAudit],
  );

  const assignUserRoles = useCallback(
    (targetUserId: string, roleIds: RoleId[]): ActionOutcome => {
      if (!canAssignRoles(actor)) {
        return { ok: false, message: 'Forbidden: Administrator role required to modify role assignments.' };
      }
      if (roleIds.length === 0) {
        return { ok: false, message: 'At least one approved role is required.' };
      }
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.userId !== targetUserId) return u;
          const nextActive = roleIds.includes(u.activeRoleId) ? u.activeRoleId : roleIds[0]!;
          return {
            ...u,
            approvedRoleIds: roleIds,
            activeRoleId: nextActive,
          };
        }),
        securityAudit: appendAudit(
          prev.securityAudit,
          actor,
          'Roles updated',
          'rbac_users_roles',
          'allow',
          `Assigned roles [${roleIds.join(', ')}] to ${targetUserId}.`,
        ),
      }));
      const token = getStoredCloudToken();
      if (token) {
        void cloudAdminRoles(targetUserId, roleIds, token);
      }
      return { ok: true, message: 'Role assignments updated.' };
    },
    [actor, appendAudit],
  );

  const assignUserFarmScope = useCallback(
    (
      targetUserId: string,
      organizationId: string | undefined,
      organizationName: string | undefined,
      ownedFarmIds: string[],
      assignedFarmIds: string[],
    ): ActionOutcome => {
      if (!canAssignRoles(actor)) {
        return { ok: false, message: 'Forbidden: Administrator role required to edit farm & organization access.' };
      }
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.userId === targetUserId
            ? {
                ...u,
                organizationId: organizationId?.trim() || undefined,
                organizationName: organizationName?.trim() || undefined,
                ownedFarmIds,
                assignedFarmIds,
              }
            : u,
        ),
        securityAudit: appendAudit(
          prev.securityAudit,
          actor,
          'Farm & organization access updated',
          'rbac_users_roles',
          'allow',
          `Scoped ${targetUserId} -> org: ${organizationName || 'none'}, owned: [${ownedFarmIds.join(', ')}], assigned: [${assignedFarmIds.join(', ')}].`,
        ),
      }));
      const token = getStoredCloudToken();
      if (token) {
        void cloudAdminScope(
          { targetUserId, organizationId, organizationName, ownedFarmIds, assignedFarmIds },
          token,
        );
      }
      return { ok: true, message: 'Farm and organization access boundaries updated.' };
    },
    [actor, appendAudit],
  );

  const toggleRolePermission = useCallback(
    (roleId: RoleId, resource: ResourceDomain, action: PermissionAction, enabled: boolean): ActionOutcome => {
      if (!canAssignRoles(actor)) {
        return { ok: false, message: 'Forbidden: Administrator role required to modify permissions.' };
      }
      if (roleId === 'platform_super_admin' && resource === 'rbac_users_roles' && !enabled) {
        return { ok: false, message: 'Super Administrator governance permissions cannot be disabled.' };
      }
      setRbacState((prev) => {
        const currentActions =
          prev.permissionOverrides?.[roleId]?.[resource]
          ?? getRolePermissions(roleId).find((g) => g.resource === resource)?.actions
          ?? [];
        const nextActions = enabled
          ? Array.from(new Set([...currentActions, action]))
          : currentActions.filter((a) => a !== action);
        return {
          ...prev,
          permissionOverrides: {
            ...(prev.permissionOverrides ?? {}),
            [roleId]: {
              ...(prev.permissionOverrides?.[roleId] ?? {}),
              [resource]: nextActions,
            },
          },
          securityAudit: appendAudit(
            prev.securityAudit,
            actor,
            `Permission ${enabled ? 'granted' : 'revoked'}`,
            resource,
            'allow',
            `${ROLE_DEFINITIONS[roleId].name}: ${action} on ${resource} -> ${enabled ? 'enabled' : 'disabled'}.`,
          ),
        };
      });
      return { ok: true, message: `${ROLE_DEFINITIONS[roleId].name}: "${action}" on ${resource} ${enabled ? 'enabled' : 'disabled'}.` };
    },
    [actor, appendAudit],
  );

  const resetPermissionOverrides = useCallback((): ActionOutcome => {
    if (!canAssignRoles(actor)) {
      return { ok: false, message: 'Forbidden: Administrator role required.' };
    }
    setRbacState((prev) => ({
      ...prev,
      permissionOverrides: {},
      securityAudit: appendAudit(prev.securityAudit, actor, 'Permission matrix reset', 'rbac_users_roles', 'info', 'Restored all default 15-role RBAC policies.'),
    }));
    return { ok: true, message: 'Restored default role permissions across all 15 roles.' };
  }, [actor, appendAudit]);

  const createCustomRole = useCallback(
    (name: string, baseRoleId: RoleId, description: string): ActionOutcome => {
      if (!canAssignRoles(actor)) {
        return { ok: false, message: 'Forbidden: Administrator role required to create roles.' };
      }
      if (!name.trim() || !description.trim()) {
        return { ok: false, message: 'Enter a role name and description.' };
      }
      const record: CustomRoleRecord = {
        id: makeRecordId('role'),
        name: name.trim(),
        baseRoleId,
        description: description.trim(),
        status: 'Active',
        createdAt: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
      };
      setRbacState((prev) => ({
        ...prev,
        customRoles: [record, ...(prev.customRoles ?? [])],
        securityAudit: appendAudit(prev.securityAudit, actor, 'Role template created', 'rbac_users_roles', 'allow', `Created role "${record.name}" modeled on ${ROLE_DEFINITIONS[baseRoleId].name}.`),
      }));
      return { ok: true, message: `Created role template "${record.name}".` };
    },
    [actor, appendAudit],
  );

  const updateCurrentProfilePhoto = useCallback(
    (avatarDataUrl: string | undefined): ActionOutcome => {
      if (!actor) return { ok: false, message: 'Sign in first to update your profile photo.' };
      setRbacState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.userId === actor.userId ? { ...u, avatarDataUrl } : u)),
        securityAudit: appendAudit(
          prev.securityAudit,
          actor,
          avatarDataUrl ? 'Profile photo updated' : 'Profile photo removed',
          'auth',
          'allow',
          `${actor.fullName} updated account avatar.`,
        ),
      }));
      const token = getStoredCloudToken();
      if (token) {
        void cloudUpdateProfilePhoto(avatarDataUrl, token);
      }
      return { ok: true, message: avatarDataUrl ? 'Profile photo saved.' : 'Profile photo removed.' };
    },
    [actor, appendAudit],
  );

  const resetRbacDemo = useCallback(() => {
    setStoredCloudToken(null);
    window.localStorage.removeItem(STORAGE_KEY);
    setRbacState(createSeedRbacState());
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      actor,
      users: rbacState.users,
      securityAudit: rbacState.securityAudit,
      permissionOverrides: rbacState.permissionOverrides ?? {},
      customRoles: rbacState.customRoles ?? [],
      cloudSyncStatus,
      refreshCloudDirectory,
      can,
      getEffectiveRoleActions,
      signInAsDemoUser,
      signInWithCredentials,
      requestAccountRecovery,
      completeAccountRecovery,
      signOut,
      switchRole,
      registerAccount,
      approveUserAccount,
      updateUserStatus,
      assignUserRoles,
      assignUserFarmScope,
      toggleRolePermission,
      resetPermissionOverrides,
      createCustomRole,
      updateCurrentProfilePhoto,
      recordAuditEvent,
      resetRbacDemo,
    }),
    [
      actor,
      rbacState.users,
      rbacState.securityAudit,
      rbacState.permissionOverrides,
      rbacState.customRoles,
      cloudSyncStatus,
      refreshCloudDirectory,
      can,
      getEffectiveRoleActions,
      signInAsDemoUser,
      signInWithCredentials,
      requestAccountRecovery,
      completeAccountRecovery,
      signOut,
      switchRole,
      registerAccount,
      approveUserAccount,
      updateUserStatus,
      assignUserRoles,
      assignUserFarmScope,
      toggleRolePermission,
      resetPermissionOverrides,
      createCustomRole,
      updateCurrentProfilePhoto,
      recordAuditEvent,
      resetRbacDemo,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
