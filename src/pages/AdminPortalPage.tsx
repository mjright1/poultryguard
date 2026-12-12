import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Checkbox,
  Dropdown,
  Field,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowDownloadRegular,
  BuildingRegular,
  CheckmarkRegular,
  DismissRegular,
  HistoryRegular,
  PeopleRegular,
  PersonSettingsRegular,
  SettingsRegular,
  ShieldCheckmarkRegular,
} from '@fluentui/react-icons';
import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ALL_PERMISSION_ACTIONS,
  ROLE_DEFINITIONS,
  getRolePermissions,
} from '../rbac/matrix';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { PORTAL_DEFINITIONS } from '../rbac/portals';
import type { RoleId } from '../rbac/types';
import { useAuth, type DirectoryUser } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { AppDialog } from '../components/AppDialog';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';
import { BarChartVisual, SegmentedStrip } from '../components/VisualCharts';

type AdminTab = 'dashboard' | 'users' | 'permissions' | 'institutions' | 'audit' | 'security';

export function AdminPortalPage() {
  const {
    actor,
    users,
    securityAudit,
    approveUserAccount,
    updateUserStatus,
    assignUserRoles,
    resetRbacDemo,
  } = useAuth();
  const { state } = useFarm();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const resolveAdminTab = (raw: string | null): AdminTab => {
    if (raw === 'dashboard' || raw === 'users' || raw === 'permissions' || raw === 'institutions' || raw === 'audit' || raw === 'security') {
      return raw;
    }
    return 'users';
  };
  const [activeTab, setActiveTab] = useState<AdminTab>(() => resolveAdminTab(searchParams.get('tab')));
  useEffect(() => {
    setActiveTab(resolveAdminTab(searchParams.get('tab')));
  }, [searchParams]);
  const [selectedRoleMatrix, setSelectedRoleMatrix] = useState<RoleId>('farmer');
  const [editUser, setEditUser] = useState<DirectoryUser | null>(null);
  const [draftRoles, setDraftRoles] = useState<RoleId[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const pendingUsers = users.filter((u) => u.status === 'pending_approval');
  const activeUsers = users.filter((u) => u.status === 'active');
  const suspendedUsers = users.filter((u) => u.status === 'suspended' || u.status === 'revoked');

  const openRoleEditor = (user: DirectoryUser) => {
    setEditUser(user);
    setDraftRoles(user.approvedRoleIds.length > 0 ? [...user.approvedRoleIds] : user.requestedRoleId ? [user.requestedRoleId] : ['farmer']);
  };

  const toggleDraftRole = (roleId: RoleId, checked: boolean) => {
    setDraftRoles((prev) => (checked ? Array.from(new Set([...prev, roleId])) : prev.filter((id) => id !== roleId)));
  };

  const saveRoleAssignment = () => {
    if (!editUser) return;
    const res = assignUserRoles(editUser.userId, draftRoles);
    setFeedback(res);
    if (res.ok) setEditUser(null);
  };

  const exportAuditCsv = () => {
    const escape = (val: string) => `"${val.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
    const rows = [
      'Timestamp,Actor,Role,Action,Resource,Decision,Detail',
      ...securityAudit.map((ev) =>
        [ev.occurredAt, ev.actorName, ev.actorRoleId, ev.action, ev.resource, ev.decision, ev.detail]
          .map(escape)
          .join(','),
      ),
    ].join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([rows], { type: 'text/csv;charset=utf-8' }));
    link.download = 'flockora-security-audit.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="ADMINISTRATOR PORTAL · PLATFORM GOVERNANCE"
        title="Platform Administration & RBAC Console"
        description="Manage stakeholder registrations, role assignments, permissions matrix, institutional verification, and security audit trails."
        action={
          <div className="page-title__actions">
            <Button appearance="secondary" icon={<SettingsRegular />} onClick={() => navigate('/settings')}>
              System Configuration
            </Button>
            <Button appearance="primary" icon={<ArrowDownloadRegular />} onClick={exportAuditCsv}>
              Export Audit CSV
            </Button>
          </div>
        }
      />

      <HeroPanel
        eyebrow="PLATFORM SUPER ADMINISTRATOR · LEAST PRIVILEGE"
        title="Enforce role boundaries across all 12 FLOCKORA portals."
        description="Approve pending registrations, assign scoped roles, suspend compromised accounts, and inspect immutable security events."
        primaryAction={<Button appearance="primary" icon={<PeopleRegular />} onClick={() => setActiveTab('users')}>Review Users &amp; Approvals ({pendingUsers.length})</Button>}
        secondaryAction={<Button appearance="secondary" icon={<ShieldCheckmarkRegular />} onClick={() => setActiveTab('permissions')}>Inspect Permission Matrix</Button>}
      />

      <section className="metric-grid metric-grid--compact" aria-label="Platform governance summary">
        <MetricTile label="Active Accounts" value={String(activeUsers.length)} icon={<PeopleRegular />} />
        <MetricTile label="Pending Approvals" value={String(pendingUsers.length)} icon={<PersonSettingsRegular />} accent />
        <MetricTile label="Roles / Portals" value={`${Object.keys(ROLE_DEFINITIONS).length} / ${Object.keys(PORTAL_DEFINITIONS).length}`} icon={<ShieldCheckmarkRegular />} />
        <MetricTile label="Security Events" value={String(securityAudit.length)} icon={<HistoryRegular />} />
      </section>
      <Card className="content-card">
        <div className="content-grid content-grid--two">
          <div>
            <strong>Account Lifecycle Distribution</strong>
            <div style={{ marginTop: 8 }}>
              <SegmentedStrip
                segments={[
                  { label: 'Active', value: activeUsers.length, color: '#2f7d4a' },
                  { label: 'Pending approval', value: pendingUsers.length, color: '#e09f3e' },
                  { label: 'Suspended / Revoked', value: suspendedUsers.length, color: '#c4314b' },
                ]}
              />
            </div>
          </div>
          <BarChartVisual
            title="Security Audit Decisions"
            height={130}
            data={[
              { label: 'Allow', value: securityAudit.filter((e) => e.decision === 'allow').length, tone: 'brand' },
              { label: 'Deny', value: securityAudit.filter((e) => e.decision === 'deny').length, tone: 'warning' },
              { label: 'Info', value: securityAudit.filter((e) => e.decision === 'info').length, tone: 'accent' },
            ]}
          />
        </div>
      </Card>

      {feedback ? (
        feedback.ok ? <div className="inline-success" role="status">{feedback.message}</div> : <FormError>{feedback.message}</FormError>
      ) : null}

      <Card className="content-card">
        <div className="panel-color-bar panel-color-bar--green">
          <span>Role-Based Access Control &amp; Platform Governance</span>
          <Badge appearance="filled" color="success">{users.length} accounts · 15 roles</Badge>
        </div>
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => {
            const next = d.value as AdminTab;
            setActiveTab(next);
            setSearchParams({ tab: next });
          }}
          className="page-tabs"
          style={{ flexWrap: 'wrap' }}
        >
          <Tab value="dashboard" icon={<ShieldCheckmarkRegular />}>Platform Dashboard</Tab>
          <Tab value="users" icon={<PeopleRegular />}>Users &amp; Roles <Badge appearance="tint">{users.length}</Badge></Tab>
          <Tab value="permissions" icon={<PersonSettingsRegular />}>Permissions Matrix</Tab>
          <Tab value="institutions" icon={<BuildingRegular />}>Institutional Management</Tab>
          <Tab value="audit" icon={<HistoryRegular />}>Audit Logs <Badge appearance="tint">{securityAudit.length}</Badge></Tab>
          <Tab value="security" icon={<SettingsRegular />}>Security Settings</Tab>
        </TabList>

        {activeTab === 'dashboard' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            <MessageBar intent="info">
              <MessageBarBody>
                <MessageBarTitle>Active Governance Session</MessageBarTitle>
                Signed in as <strong>{actor?.fullName}</strong> ({actor?.email}). Currently operating against local RBAC demonstration storage; Stage 7 connects this console to PostgreSQL + JWT middleware.
              </MessageBarBody>
            </MessageBar>
            <Card className="record-row">
              <div className="record-row__main">
                <strong>Pending Registration Queue</strong>
                <Caption1>{pendingUsers.length} account(s) awaiting Administrator approval before gaining portal access.</Caption1>
              </div>
              <Button appearance="primary" onClick={() => setActiveTab('users')}>Open Approval Queue</Button>
            </Card>
            <Card className="record-row">
              <div className="record-row__main">
                <strong>Suspended / Revoked Accounts</strong>
                <Caption1>{suspendedUsers.length} inactive or suspended account(s).</Caption1>
              </div>
              <Badge appearance="tint" color={suspendedUsers.length > 0 ? 'warning' : 'success'}>{suspendedUsers.length} restricted</Badge>
            </Card>
          </div>
        ) : null}

        {activeTab === 'users' ? (
          <div style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="User Directory, Approvals & Role Assignment" icon={<PeopleRegular />} />}
              description="Approve pending registrations, edit approved roles, or suspend/reactivate accounts."
            />
            <div className="table-scroll">
              <Table aria-label="FLOCKORA users and roles">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>User &amp; Organization</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Approved / Requested Roles</TableHeaderCell>
                    <TableHeaderCell>Actions</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((user) => (
                    <TableRow key={user.userId}>
                      <TableCell>
                        <strong>{user.fullName}</strong>
                        <br />
                        <Caption1>{user.email} {user.organizationName ? `· ${user.organizationName}` : ''}</Caption1>
                      </TableCell>
                      <TableCell>
                        <Badge
                          appearance="tint"
                          color={user.status === 'active' ? 'success' : user.status === 'pending_approval' ? 'warning' : 'danger'}
                        >
                          {user.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {user.approvedRoleIds.length > 0
                          ? user.approvedRoleIds.map((r) => ROLE_DEFINITIONS[r].name).join(', ')
                          : user.requestedRoleId
                            ? `Requested: ${ROLE_DEFINITIONS[user.requestedRoleId].name}`
                            : 'None'}
                      </TableCell>
                      <TableCell>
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
                          {user.status === 'suspended' || user.status === 'revoked' ? (
                            <Button
                              size="small"
                              appearance="primary"
                              onClick={() => setFeedback(updateUserStatus(user.userId, 'active'))}
                            >
                              Reactivate
                            </Button>
                          ) : null}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : null}

        {activeTab === 'permissions' ? (
          <div style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Role & Permission Matrix Inspector" icon={<ShieldCheckmarkRegular />} />}
              description="All 15 stakeholder roles evaluated against the 10 FLOCKORA permission verbs (deny by default)."
            />
            <Field label="Inspect role" style={{ maxWidth: 360, marginBottom: 14 }}>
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
            <div className="table-scroll">
              <Table aria-label="Role permission grants">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Resource Domain</TableHeaderCell>
                    <TableHeaderCell>Scope</TableHeaderCell>
                    <TableHeaderCell>Allowed Actions ({ALL_PERMISSION_ACTIONS.length} verbs supported)</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {getRolePermissions(selectedRoleMatrix).map((grant) => (
                    <TableRow key={grant.resource}>
                      <TableCell><strong>{grant.resource}</strong></TableCell>
                      <TableCell><Badge appearance="outline">{grant.scope}</Badge></TableCell>
                      <TableCell>{grant.actions.join(', ')}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        ) : null}

        {activeTab === 'institutions' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Institutional & Partner Directory (Stage 6 Connect Ready)" icon={<BuildingRegular />} />}
              description={`${state.partners.length} seeded organization entries. Full institutional registration and API app approvals expand in Stage 6.`}
            />
            {state.partners.map((partner) => (
              <Card key={partner.id} className="record-row">
                <div className="record-row__main">
                  <strong>{partner.name} · {partner.category}</strong>
                  <Caption1>{partner.focus} · {partner.note}</Caption1>
                </div>
                <Badge appearance="tint" color="informative">Directory entry</Badge>
              </Card>
            ))}
          </div>
        ) : null}

        {activeTab === 'audit' ? (
          <div style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Security & Access Audit Log" icon={<HistoryRegular />} />}
              description="Records logins, role switches, approvals, suspensions, and blocked access attempts."
            />
            <div className="audit-timeline">
              {securityAudit.map((ev) => (
                <div className="audit-row" key={ev.id}>
                  <span className="audit-marker"><ShieldCheckmarkRegular /></span>
                  <div>
                    <strong>{ev.action} · <Badge appearance="tint" color={ev.decision === 'deny' ? 'danger' : ev.decision === 'allow' ? 'success' : 'informative'}>{ev.decision}</Badge></strong>
                    <Caption1>{ev.actorName} ({ROLE_DEFINITIONS[ev.actorRoleId].name}) · {ev.detail}</Caption1>
                  </div>
                  <Caption1>{ev.occurredAt}</Caption1>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === 'security' ? (
          <div className="record-list" style={{ marginTop: 14 }}>
            <Title3>FLOCKORA Security &amp; Huawei Cloud Integration Posture</Title3>
            <Body1>• Deny-by-default authorization: unauthenticated, pending, suspended, and revoked accounts are blocked from all protected routes and actions.</Body1>
            <Body1>• Anti-IDOR enforcement: cross-farm URL tampering (`?farmId=...`) and cross-farm API calls return `403 Access Restricted`.</Body1>
            <Body1>• Self-escalation protection: users cannot assign themselves privileged roles or switch to unapproved roles.</Body1>
            <Title3 style={{ marginTop: 10 }}>Huawei Cloud &amp; Fallback Service Registry</Title3>
            <div className="table-scroll">
              <Table aria-label="Huawei Cloud service adapters">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Service</TableHeaderCell>
                    <TableHeaderCell>Role in FLOCKORA</TableHeaderCell>
                    <TableHeaderCell>Mode</TableHeaderCell>
                    <TableHeaderCell>Endpoint / Fallback</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {getHuaweiServiceStatuses().map((svc) => (
                    <TableRow key={svc.id}>
                      <TableCell><strong>{svc.name}</strong></TableCell>
                      <TableCell>{svc.roleInFlockora}</TableCell>
                      <TableCell><Badge appearance="tint" color={svc.configured ? 'success' : 'warning'}>{svc.modeLabel}</Badge></TableCell>
                      <TableCell><Caption1>{svc.endpointHint}</Caption1></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="hero-actions">
              <Button appearance="secondary" onClick={() => { resetRbacDemo(); setFeedback({ ok: true, message: 'RBAC demonstration directory reset to seed profiles.' }); }}>
                Reset RBAC Demo Directory
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <AppDialog
        open={editUser !== null}
        title={`Assign Roles · ${editUser?.fullName ?? ''}`}
        description="Select one or more approved roles for this user. Changes are logged to the security audit trail."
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
    </div>
  );
}

function MetricTile({ label, value, icon, accent = false }: { label: string; value: string; icon: ReactNode; accent?: boolean }) {
  return (
    <Card className={accent ? 'metric-card metric-card--accent' : 'metric-card'}>
      <div className="metric-summary">
        <span className="metric-icon">{icon}</span>
        <div>
          <div className="metric-value">{value}</div>
          <Caption1 className="metric-note">{label}</Caption1>
        </div>
      </div>
    </Card>
  );
}
