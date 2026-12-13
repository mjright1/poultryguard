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
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Textarea,
  Title3,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowRightRegular,
  BuildingRegular,
  CheckmarkRegular,
  CodeRegular,
  ContactCardRegular,
  DatabaseRegular,
  DismissRegular,
  DocumentRegular,
  EyeRegular,
  FoodRegular,
  HistoryRegular,
  LockClosedRegular,
  PeopleRegular,
  PlugConnectedRegular,
  SearchRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  DataAccessRequest,
  DeveloperApp,
  Disclosure,
  InstitutionalOrg,
  InstitutionCategory,
  InstitutionIntegrationStatus,
  InstitutionVerificationStatus,
  PartnerCapabilityTag,
  PartnerRequest,
  SyncItem,
} from '../api/types';
import { DATA_CATEGORY_LABELS, INSTITUTION_CATEGORY_LABELS, SEED_CONNECT_STATE } from '../connect/connectSeed';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, FormError, HeroPanel, PageTitle, SectionHeading, ValueChainStrip } from '../components/PagePrimitives';

type DirectoryFilter = 'all' | 'finance' | 'supply' | 'vet_lab' | 'public_research' | 'tech';
type ConnectWorkspaceTab = 'directory' | 'consent' | 'integrations' | 'developer' | 'verification';
type VerificationStageFilter = 'all' | InstitutionVerificationStatus;

const AVAILABLE_API_SCOPES = [
  'read:farm_records',
  'read:poultry_houses',
  'read:egg_ledger',
  'write:sensor_telemetry',
  'read:vision_sessions',
  'read:herbal_approved',
];

const CONNECT_API_DOCS = [
  { method: 'POST', path: '/api/v1/auth/login', scope: 'Public', desc: 'Authenticate organization user and return JWT + role scope.' },
  { method: 'GET', path: '/api/v1/farms/:farmId/flocks', scope: 'read:farm_records', desc: 'Read farm flock inventory only when explicit farmer consent exists.' },
  { method: 'GET', path: '/api/v1/farms/:farmId/eggs', scope: 'read:egg_ledger', desc: 'Retrieve reconciled egg ledger batches for consented SACCOs or buyers.' },
  { method: 'POST', path: '/api/v1/connect/consents/:id/decide', scope: 'approve:consent_sharing', desc: 'Farmer approval/rejection of time-limited partner data requests.' },
  { method: 'POST', path: '/cv/v1/flock/analyze', scope: 'write:vision_sessions', desc: 'Analyze uploaded flock video and attach session counts.' },
  { method: 'GET', path: '/api/v1/herbal/records', scope: 'read:herbal_approved', desc: 'Read reviewer-approved educational herbal repository records.' },
];

function iconForCategory(category: InstitutionCategory): ReactNode {
  if (category === 'feed_supplier' || category === 'hatchery') return <FoodRegular />;
  if (category === 'veterinary_provider' || category === 'insurer' || category === 'laboratory') return <ShieldCheckmarkRegular />;
  if (category === 'buyer') return <BuildingRegular />;
  if (category === 'government') return <DocumentRegular />;
  if (category === 'technology_provider') return <CodeRegular />;
  return <ContactCardRegular />;
}

function matchesFilter(org: InstitutionalOrg, filter: DirectoryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'finance') return org.category === 'bank' || org.category === 'sacco' || org.category === 'insurer';
  if (filter === 'supply') return org.category === 'buyer' || org.category === 'hatchery' || org.category === 'feed_supplier';
  if (filter === 'vet_lab') return org.category === 'veterinary_provider' || org.category === 'laboratory';
  if (filter === 'public_research') return org.category === 'government' || org.category === 'research_institution' || org.category === 'development_org';
  return org.category === 'technology_provider';
}

function capabilityBadgeClass(cap: PartnerCapabilityTag): string {
  if (cap === 'Read') return 'fc-cap-pill fc-cap-pill--read';
  if (cap === 'Write') return 'fc-cap-pill fc-cap-pill--write';
  if (cap === 'Execute' || cap === 'Sandbox API') return 'fc-cap-pill fc-cap-pill--execute';
  if (cap === 'Consent-Only') return 'fc-cap-pill fc-cap-pill--consent';
  return 'fc-cap-pill fc-cap-pill--neutral';
}

function computeExpiryDate(days: number): string {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function PartnersPage() {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const { actor, can } = useAuth();
  const language = state.settings.language;
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const previewState = usePreviewState();

  const connect = state.extension.connect ?? SEED_CONNECT_STATE;
  const canApproveOrg = can('approve', 'partner_directory').allowed;
  const canApproveConsent = can('approve', 'consent_sharing').allowed;
  const canRevokeConsent = can('revoke', 'consent_sharing').allowed;
  const canViewDeveloper = can('view', 'developer_integrations').allowed;
  const canCreateDevApp = can('create', 'developer_integrations').allowed;
  const canApproveDevApp = can('approve', 'developer_integrations').allowed;

  const [activeTab, setActiveTab] = useState<ConnectWorkspaceTab>('directory');
  const [filter, setFilter] = useState<DirectoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [verificationFilter, setVerificationFilter] = useState<VerificationStageFilter>('all');
  const [logFilter, setLogFilter] = useState<'all' | 'error'>('all');

  useEffect(() => {
    const f = searchParams.get('filter');
    if (f === 'supply' || f === 'finance' || f === 'vet_lab' || f === 'public_research' || f === 'tech' || f === 'all') {
      setFilter(f);
    }
    const tab = searchParams.get('tab');
    if (tab === 'directory' || tab === 'consent' || tab === 'integrations' || tab === 'developer' || tab === 'verification') {
      setActiveTab(tab);
    }
  }, [searchParams]);

  const switchTab = (nextTab: ConnectWorkspaceTab) => {
    setActiveTab(nextTab);
    setSearchParams({ tab: nextTab, ...(filter !== 'all' ? { filter } : {}) });
  };

  // Dialog & inspector states
  const [selectedOrg, setSelectedOrg] = useState<InstitutionalOrg | null>(null);
  const [inspectOrg, setInspectOrg] = useState<InstitutionalOrg | null>(
    () => connect.organizations[0] ?? null,
  );
  const [requestText, setRequestText] = useState('');
  const [consent, setConsent] = useState(false);

  // Farmer Consent Approval Modal
  const [approveTarget, setApproveTarget] = useState<DataAccessRequest | null>(null);
  const [consentDays, setConsentDays] = useState('30');

  // Register institution modal
  const [registerOpen, setRegisterOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgCategory, setOrgCategory] = useState<InstitutionCategory>('sacco');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgEmail, setOrgEmail] = useState('');
  const [orgPhone, setOrgPhone] = useState('');
  const [orgLocations, setOrgLocations] = useState('Kampala, Wakiso');

  // Embedded developer app form
  const [devAppName, setDevAppName] = useState('');
  const [devAppDesc, setDevAppDesc] = useState('');
  const [devScopes, setDevScopes] = useState<string[]>(['read:poultry_houses']);

  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const pendingRequests = connect.accessRequests.filter((r) => r.status === 'pending');
  const activeDisclosures = state.disclosures.filter((d) => d.status !== 'Revoked');

  const visibleOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return connect.organizations.filter((item) => {
      if (!matchesFilter(item, filter)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        INSTITUTION_CATEGORY_LABELS[item.category].toLowerCase().includes(q) ||
        item.serviceLocations.some((loc) => loc.toLowerCase().includes(q)) ||
        (item.apiConnectorType ?? '').toLowerCase().includes(q) ||
        item.serviceDescription.toLowerCase().includes(q)
      );
    });
  }, [connect.organizations, filter, searchQuery]);

  const verificationCounts = useMemo(
    () => ({
      registered: connect.organizations.filter((o) => o.verificationStatus === 'registered').length,
      pending: connect.organizations.filter((o) => o.verificationStatus === 'pending').length,
      verified: connect.organizations.filter((o) => o.verificationStatus === 'verified').length,
      connected: connect.organizations.filter((o) => o.verificationStatus === 'connected').length,
      suspended: connect.organizations.filter((o) => o.verificationStatus === 'suspended').length,
    }),
    [connect.organizations],
  );

  const verificationFilteredOrgs = useMemo(
    () =>
      connect.organizations.filter(
        (org) => verificationFilter === 'all' || org.verificationStatus === verificationFilter,
      ),
    [connect.organizations, verificationFilter],
  );

  const visibleApps = canApproveDevApp
    ? connect.developerApps
    : connect.developerApps.filter((a) => a.ownerUserId === actor?.userId);

  const visibleLogs = connect.developerLogs.filter(
    (log) =>
      (logFilter === 'all' || log.level === 'error') &&
      (canApproveDevApp || canApproveOrg || visibleApps.some((a) => a.id === log.appId)),
  );

  const connectAuditEvents = useMemo(
    () =>
      state.audit.filter((evt) =>
        /consent|disclosure|institution|partner|developer/i.test(`${evt.action} ${evt.detail}`),
      ),
    [state.audit],
  );

  // Authorized Partner Dashboard calculation: NEVER exposes data automatically upon registration
  const inspectedOrgGrants = useMemo(() => {
    if (!inspectOrg) return [];
    const verifiedOrConnected =
      inspectOrg.verificationStatus === 'verified' || inspectOrg.verificationStatus === 'connected';
    if (!verifiedOrConnected) return [];
    return activeDisclosures.filter((d) =>
      d.partner.toLowerCase().includes(inspectOrg.name.toLowerCase()) ||
      inspectOrg.name.toLowerCase().includes(d.partner.toLowerCase()),
    );
  }, [inspectOrg, activeDisclosures]);

  const submitConnectionRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedOrg || !consent || !requestText.trim()) {
      setError('Add a proposal or request purpose and explicitly authorize this simulated request.');
      return;
    }
    const request: PartnerRequest = {
      id: makeRecordId('request'),
      partner: selectedOrg.name,
      request: requestText.trim(),
      requestedAt: `Today · ${currentTimeLabel()}`,
      status: 'Simulated request created',
    };
    const queueItem: SyncItem | null = state.settings.offlineMode
      ? {
          id: makeRecordId('sync'),
          record: `Partner proposal · ${selectedOrg.name}`,
          detail: requestText.trim(),
          queuedAt: currentTimeLabel(),
          status: 'Queued',
          conflict: null,
          resolution: null,
        }
      : null;
    dispatch({ type: 'partner-request', request, queueItem });
    setConfirmation(`Partnership proposal logged for ${selectedOrg.name}. No farmer records were shared automatically.`);
    setSelectedOrg(null);
    setRequestText('');
    setConsent(false);
    setError('');
  };

  const registerInstitution = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!orgName.trim() || !orgDesc.trim() || !orgEmail.trim()) {
      setError('Organization name, service description, and contact email are required.');
      return;
    }
    const organization: InstitutionalOrg = {
      id: makeRecordId('org'),
      name: orgName.trim(),
      category: orgCategory,
      serviceDescription: orgDesc.trim(),
      contactEmail: orgEmail.trim(),
      contactPhone: orgPhone.trim() || 'Not specified',
      serviceLocations: orgLocations.split(',').map((s) => s.trim()).filter(Boolean),
      verificationStatus: 'pending',
      integrationStatus: 'Directory only',
      capabilities: ['Consent-Only'],
      apiConnectorType: 'Directory Registration',
      usageCount: 0,
      errorCount24h: 0,
      registeredByUserId: actor?.userId,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    dispatch({
      type: 'register-organization',
      organization,
      audit: makeAudit(
        'Institution registered',
        `${organization.name} (${organization.category}) -> pending verification (zero automatic data access)`,
      ),
    });
    setRegisterOpen(false);
    setOrgName('');
    setOrgDesc('');
    setOrgEmail('');
    setOrgPhone('');
    setError('');
    setConfirmation(`${organization.name} registered in Pending verification status.`);
  };

  const updateOrganizationVerification = (
    org: InstitutionalOrg,
    verificationStatus: InstitutionVerificationStatus,
    integrationStatus: InstitutionIntegrationStatus,
  ) => {
    dispatch({
      type: 'update-organization-status',
      organizationId: org.id,
      verificationStatus,
      integrationStatus,
      audit: makeAudit(
        'Institution status updated',
        `${org.name} -> ${verificationStatus} / ${integrationStatus}`,
      ),
    });
    if (inspectOrg?.id === org.id) {
      setInspectOrg({ ...org, verificationStatus, integrationStatus });
    }
    setConfirmation(`${org.name} updated to ${verificationStatus} (${integrationStatus}).`);
  };

  const decideConsentRequest = (req: DataAccessRequest, decision: 'approved' | 'rejected') => {
    if (!canApproveConsent) return;
    if (decision === 'rejected') {
      dispatch({
        type: 'decide-access-request',
        requestId: req.id,
        decision: 'rejected',
        decidedBy: actor?.fullName ?? 'Farmer',
        decidedAt: `Today · ${currentTimeLabel()}`,
        audit: makeAudit('Consent request rejected', `${req.organizationName} (${req.purpose})`),
      });
      setConfirmation(`Rejected ${req.organizationName} data access request.`);
      return;
    }

    const days = Math.max(1, Number(consentDays) || req.requestedDurationDays);
    const expiresAt = computeExpiryDate(days);
    const disclosure: Disclosure = {
      id: makeRecordId('disclosure'),
      record: req.dataCategories.map((c) => DATA_CATEGORY_LABELS[c]).join(', '),
      partner: req.organizationName,
      purpose: req.purpose,
      dataCategories: req.dataCategories,
      durationDays: days,
      expiresAt,
      status: 'Purpose limited',
      createdAt: `Today · ${currentTimeLabel()}`,
    };
    dispatch({
      type: 'decide-access-request',
      requestId: req.id,
      decision: 'approved',
      disclosure,
      decidedBy: actor?.fullName ?? 'Farmer',
      decidedAt: `Today · ${currentTimeLabel()}`,
      audit: makeAudit('Consent approved', `${req.organizationName} for ${days}d (${req.dataCategories.join(', ')})`),
    });
    setApproveTarget(null);
    setConfirmation(`Approved ${req.organizationName} scoped access for ${days} day(s) until ${expiresAt}.`);
  };

  const revokeDisclosure = (disclosure: Disclosure) => {
    if (!canRevokeConsent) return;
    dispatch({
      type: 'revoke-disclosure',
      disclosureId: disclosure.id,
      audit: makeAudit('Disclosure revoked', `${disclosure.partner} · ${disclosure.record}`),
    });
    setConfirmation(`Revoked data access for ${disclosure.partner}.`);
  };

  const registerDevApp = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!devAppName.trim() || !devAppDesc.trim() || devScopes.length === 0) {
      setError('Enter an application name, description, and at least one API scope.');
      return;
    }
    const appId = makeRecordId('app');
    const prefix = `flk_dev_${Math.random().toString(36).slice(2, 6)}`;
    const app: DeveloperApp = {
      id: appId,
      ownerUserId: actor?.userId ?? 'unknown',
      ownerName: actor?.fullName ?? 'Developer',
      appName: devAppName.trim(),
      description: devAppDesc.trim(),
      requestedScopes: devScopes,
      approvedScopes: [],
      keyPrefix: prefix,
      status: 'pending',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    dispatch({
      type: 'register-developer-app',
      app,
      log: {
        id: makeRecordId('devlog'),
        appId,
        appName: app.appName,
        level: 'info',
        endpoint: 'POST /api/v1/developer/apps',
        statusCode: 201,
        message: `Registered integration request (${prefix}...) awaiting Administrator approval.`,
        occurredAt: `Today · ${currentTimeLabel()}`,
      },
      audit: makeAudit('Developer app registered', `${app.appName} (${devScopes.join(', ')})`),
    });
    setDevAppName('');
    setDevAppDesc('');
    setError('');
    setConfirmation(`Application "${app.appName}" submitted with key prefix ${prefix}•••••••• (no secret exposed in frontend).`);
  };

  const updateDevAppStatus = (app: DeveloperApp, status: DeveloperApp['status']) => {
    const approvedScopes = status === 'approved' || status === 'sandbox_active' ? app.requestedScopes : [];
    dispatch({
      type: 'update-developer-app-status',
      appId: app.id,
      status,
      approvedScopes,
      log: {
        id: makeRecordId('devlog'),
        appId: app.id,
        appName: app.appName,
        level: status === 'revoked' || status === 'suspended' ? 'error' : 'info',
        endpoint: `PATCH /api/v1/developer/apps/${app.id}`,
        statusCode: 200,
        message: `Application status updated to ${status} by ${actor?.fullName ?? 'Admin'}.`,
        occurredAt: `Today · ${currentTimeLabel()}`,
      },
      audit: makeAudit('Developer app status updated', `${app.appName} -> ${status}`),
    });
    setConfirmation(`${app.appName} status updated to ${status}.`);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="FLOCKORA CONNECT · ECOSYSTEM BRIDGE"
        title={t(language, 'partners')}
        description="Connect poultry farmers securely with banks, SACCOs, insurers, buyers, hatcheries, NGOs, labs, government desks, and verified APIs."
        action={
          <div className="page-title__actions">
            <Button appearance="secondary" icon={<AddRegular />} onClick={() => { setRegisterOpen(true); setError(''); }}>
              Register Institution
            </Button>
            {canViewDeveloper ? (
              <Button appearance="secondary" icon={<CodeRegular />} onClick={() => navigate('/portal/developer')}>
                Full Developer Portal
              </Button>
            ) : null}
            <Button appearance="primary" icon={<ShieldCheckmarkRegular />} onClick={() => switchTab('consent')}>
              {t(language, 'manageAccess')}
            </Button>
          </div>
        }
      />

      <HeroPanel
        eyebrow="VALUE CHAIN & INTEGRATION LAYER · LEAST-PRIVILEGE BY DEFAULT"
        title="Verified partners, explicit farmer consent, zero automatic data exposure."
        description="Every financial institution, buyer, government desk, lab, NGO, or API client must pass verification and obtain scoped farmer consent before viewing any farm data."
        heroImage="images/connect-handshake.jpg"
        statusLabel={`${verificationCounts.verified + verificationCounts.connected} Verified / Connected`}
        statusDetail={`${pendingRequests.length} pending consent request(s) · Farm: ${farmCtx.activeFarmName}`}
        primaryAction={<Button appearance="primary" icon={<PeopleRegular />} onClick={() => switchTab('consent')}>Manage Farmer Consents</Button>}
        secondaryAction={<Button appearance="secondary" icon={<ArrowRightRegular />} onClick={() => setRegisterOpen(true)}>Register Organization</Button>}
      />

      <section className="metric-grid" aria-label="FLOCKORA Connect summary">
        <Card className="kpi-stat-card" onClick={() => switchTab('directory')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Institutional Directory</span>
            <strong className="kpi-stat-value">{connect.organizations.length}</strong>
            <span className="kpi-stat-delta kpi-delta--green">
              {verificationCounts.connected} connected · {verificationCounts.verified} verified
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card" onClick={() => switchTab('consent')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Consent &amp; Data Grants</span>
            <strong className="kpi-stat-value">{activeDisclosures.length}</strong>
            <span className="kpi-stat-delta kpi-delta--amber">{pendingRequests.length} awaiting farmer decision</span>
          </div>
        </Card>
        <Card className="kpi-stat-card" onClick={() => switchTab('integrations')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">API Monitoring</span>
            <strong className="kpi-stat-value">{visibleLogs.length}</strong>
            <span className="kpi-stat-delta kpi-delta--blue">
              {visibleLogs.filter((l) => l.level === 'error').length} blocked / 403 alert(s)
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card" onClick={() => switchTab('verification')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Verification Queue</span>
            <strong className="kpi-stat-value">{verificationCounts.pending + verificationCounts.registered}</strong>
            <span className="kpi-stat-delta kpi-delta--muted">{verificationCounts.suspended} suspended</span>
          </div>
        </Card>
      </section>

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Zero Automatic Access &amp; Independent Financial Underwriting</MessageBarTitle>
          Registering an organization NEVER grants access to private farm records. Access requires verified standing plus active farmer consent. Organizations labeled <strong>Simulated integration</strong> or <strong>Directory only</strong> do not transmit live external payloads; banks, SACCOs, and insurers make independent credit/underwriting decisions.
        </MessageBarBody>
      </MessageBar>

      {confirmation ? <div className="inline-success" role="status">{confirmation}</div> : null}

      {/* Clean Connections & Governance Shell inspired by reference UI in FLOCKORA Emerald */}
      <section className="fc-workspace-shell" aria-label="FLOCKORA Connect Hub">
        <div className="fc-workspace-header">
          <div className="fc-workspace-title-row">
            <div className="fc-workspace-icon" aria-hidden="true">
              <PlugConnectedRegular fontSize={22} />
            </div>
            <div>
              <Title3>Ecosystem Connections &amp; Governance</Title3>
              <Caption1 style={{ display: 'block' }}>
                Manage institutional partners, farmer consents, API sandbox integrations, verification states &amp; data-sharing history
              </Caption1>
            </div>
          </div>
          <Button appearance="outline" size="small" icon={<ShieldCheckmarkRegular />} onClick={() => navigate('/traceability')}>
            Open FarmTrust Ledger
          </Button>
        </div>

        <nav className="fc-tabs-bar" aria-label="FLOCKORA Connect sections">
          <button
            type="button"
            className={`fc-tab-btn ${activeTab === 'directory' ? 'is-active' : ''}`}
            onClick={() => switchTab('directory')}
          >
            <BuildingRegular fontSize={15} />
            <span>Institutional Directory</span>
            <span className="fc-tab-count">{connect.organizations.length}</span>
          </button>
          <button
            type="button"
            className={`fc-tab-btn ${activeTab === 'consent' ? 'is-active' : ''}`}
            onClick={() => switchTab('consent')}
          >
            <ShieldCheckmarkRegular fontSize={15} />
            <span>Consent &amp; Data History</span>
            <span className="fc-tab-count">{pendingRequests.length + activeDisclosures.length}</span>
          </button>
          <button
            type="button"
            className={`fc-tab-btn ${activeTab === 'integrations' ? 'is-active' : ''}`}
            onClick={() => switchTab('integrations')}
          >
            <DatabaseRegular fontSize={15} />
            <span>API &amp; Integration Monitoring</span>
            <span className="fc-tab-count">{visibleLogs.length}</span>
          </button>
          <button
            type="button"
            className={`fc-tab-btn ${activeTab === 'developer' ? 'is-active' : ''}`}
            onClick={() => switchTab('developer')}
          >
            <CodeRegular fontSize={15} />
            <span>Developer Workspace</span>
            <span className="fc-tab-count">{visibleApps.length}</span>
          </button>
          <button
            type="button"
            className={`fc-tab-btn ${activeTab === 'verification' ? 'is-active' : ''}`}
            onClick={() => switchTab('verification')}
          >
            <HistoryRegular fontSize={15} />
            <span>Verification &amp; Proposals</span>
            <span className="fc-tab-count">{verificationCounts.pending + verificationCounts.registered}</span>
          </button>
        </nav>

        {/* TAB 1: Institutional Directory & Authorized Partner Dashboard */}
        {activeTab === 'directory' && (
          <>
            <div className="fc-toolbar">
              <Input
                value={searchQuery}
                onChange={(_, d) => setSearchQuery(d.value)}
                contentBefore={<SearchRegular />}
                placeholder="Search organizations by name, category, location or API..."
                style={{ flex: '1 1 280px', maxWidth: '460px' }}
                aria-label="Search institutional directory"
              />
              <div className="fc-toolbar-right">
                <Dropdown
                  value={
                    filter === 'all'
                      ? 'All Categories'
                      : filter === 'finance'
                        ? 'Banks, SACCOs & Insurers'
                        : filter === 'supply'
                          ? 'Buyers, Hatcheries & Feed'
                          : filter === 'vet_lab'
                            ? 'Vets & Laboratories'
                            : filter === 'public_research'
                              ? 'Gov, Research & NGOs'
                              : 'Technology Providers'
                  }
                  selectedOptions={[filter]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setFilter(d.optionValue as DirectoryFilter);
                  }}
                >
                  <Option value="all" text={`All Categories (${connect.organizations.length})`}>
                    All Categories ({connect.organizations.length})
                  </Option>
                  <Option value="finance">Banks, SACCOs &amp; Insurers</Option>
                  <Option value="supply">Buyers, Hatcheries &amp; Feed</Option>
                  <Option value="vet_lab">Vets &amp; Laboratories</Option>
                  <Option value="public_research">Gov, Research &amp; NGOs</Option>
                  <Option value="tech">Technology Providers</Option>
                </Dropdown>
                <Button appearance="primary" icon={<AddRegular />} onClick={() => { setRegisterOpen(true); setError(''); }}>
                  + Connect Organization
                </Button>
              </div>
            </div>

            <DataRegion
              state={previewState}
              title="Institutional directory"
              onRetry={() => undefined}
              emptyAction={<Button appearance="primary" onClick={() => { setFilter('all'); setSearchQuery(''); }}>Reset directory filters</Button>}
              emptyMessage="No institutions match this search or filter"
            >
              <div className="fc-table-wrap">
                <Table className="fc-dir-table" aria-label="FLOCKORA Institutional Directory Table">
                  <TableHeader>
                    <TableRow>
                      <TableHeaderCell style={{ width: '25%' }}>ORGANIZATION</TableHeaderCell>
                      <TableHeaderCell style={{ width: '16%' }}>TYPE</TableHeaderCell>
                      <TableHeaderCell style={{ width: '13%' }}>SERVICE SCOPE</TableHeaderCell>
                      <TableHeaderCell style={{ width: '16%' }}>CAPABILITIES</TableHeaderCell>
                      <TableHeaderCell style={{ width: '7%' }}>USAGE</TableHeaderCell>
                      <TableHeaderCell style={{ width: '10%' }}>STATUS</TableHeaderCell>
                      <TableHeaderCell style={{ width: '13%' }}>ACTIONS</TableHeaderCell>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visibleOrgs.map((org) => (
                      <TableRow key={org.id}>
                        <TableCell>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', paddingBlock: '6px', minWidth: 0 }}>
                            <span className="partner-icon" style={{ width: 32, height: 32, flexShrink: 0 }}>
                              {iconForCategory(org.category)}
                            </span>
                            <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                              <strong style={{ display: 'block', color: '#0f5629' }}>{org.name}</strong>
                              <Caption1 style={{ display: 'block', overflowWrap: 'anywhere' }}>
                                {org.contactEmail} · {org.serviceLocations.join(', ')}
                              </Caption1>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Body1>{INSTITUTION_CATEGORY_LABELS[org.category]}</Body1>
                          <Caption1 style={{ display: 'block' }}>{org.apiConnectorType ?? org.integrationStatus}</Caption1>
                        </TableCell>
                        <TableCell>
                          <Caption1>{org.integrationStatus}</Caption1>
                        </TableCell>
                        <TableCell>
                          <div>
                            {(org.capabilities ?? ['Consent-Only']).map((cap) => (
                              <span key={cap} className={capabilityBadgeClass(cap)}>
                                {cap}
                              </span>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Body1>{org.usageCount ?? 0}</Body1>
                        </TableCell>
                        <TableCell>
                          <span className={`fc-status-pill fc-status-pill--${org.verificationStatus}`}>
                            {org.verificationStatus}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="inline-actions">
                            <Button
                              size="small"
                              appearance={inspectOrg?.id === org.id ? 'primary' : 'outline'}
                              icon={<EyeRegular />}
                              onClick={() => setInspectOrg(org)}
                            >
                              Partner View
                            </Button>
                            <Button
                              size="small"
                              appearance="secondary"
                              onClick={() => {
                                setSelectedOrg(org);
                                setRequestText(org.serviceDescription);
                                setError('');
                                setConsent(false);
                              }}
                            >
                              Request
                            </Button>
                            {canApproveOrg && (org.verificationStatus === 'pending' || org.verificationStatus === 'registered') ? (
                              <Button
                                size="small"
                                appearance="subtle"
                                icon={<CheckmarkRegular />}
                                onClick={() => updateOrganizationVerification(org, 'verified', 'Simulated integration')}
                              >
                                Verify
                              </Button>
                            ) : null}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </DataRegion>

            {/* Scoped Partner Dashboard Inspector */}
            {inspectOrg && (
              <div className="fc-body-pad" style={{ borderTop: '1px solid #e6eee8', background: '#fafdfb' }}>
                <SectionHeading
                  title={`Partner Portal View — ${inspectOrg.name}`}
                  icon={<ShieldCheckmarkRegular />}
                  action={
                    <Badge appearance="outline">{INSTITUTION_CATEGORY_LABELS[inspectOrg.category]}</Badge>
                  }
                />
                <div className={`fc-partner-gate ${inspectedOrgGrants.length > 0 ? 'is-authorized' : 'is-locked'}`}>
                  <div className="split-row wrap-row">
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      {inspectedOrgGrants.length > 0 ? <ShieldCheckmarkRegular /> : <LockClosedRegular />}
                      <strong>
                        {inspectedOrgGrants.length > 0
                          ? `Authorized Partner Scope (${inspectedOrgGrants.length} active farmer consent grant(s))`
                          : 'Zero Private Farm Data Exposed — Consent & Verification Gate Enforced'}
                      </strong>
                    </div>
                    <span className={`fc-status-pill fc-status-pill--${inspectOrg.verificationStatus}`}>
                      Status: {inspectOrg.verificationStatus}
                    </span>
                  </div>

                  <Body1>{inspectOrg.serviceDescription}</Body1>

                  {inspectOrg.verificationStatus !== 'verified' && inspectOrg.verificationStatus !== 'connected' ? (
                    <Caption1 style={{ color: '#92400e' }}>
                      Blocked: This organization is currently marked <strong>{inspectOrg.verificationStatus}</strong>. Unverified or suspended partners cannot receive farm data even if consent requests exist.
                    </Caption1>
                  ) : inspectedOrgGrants.length === 0 ? (
                    <Caption1 style={{ color: '#92400e' }}>
                      Verified standing alone does not unlock farm records. This partner sees only public directory metadata until a farmer explicitly approves a scoped disclosure in the <strong>Consent &amp; Data History</strong> tab.
                    </Caption1>
                  ) : (
                    <div className="record-list">
                      {inspectedOrgGrants.map((grant) => (
                        <div className="record-row record-row--compact" key={grant.id}>
                          <div className="record-row__icon"><ShieldCheckmarkRegular /></div>
                          <div className="record-row__main">
                            <strong>Authorized categories: {grant.record}</strong>
                            <Caption1>Purpose: {grant.purpose} · Expires: {grant.expiresAt ?? 'Until revoked'}</Caption1>
                            <Caption1>
                              Shared summary for {farmCtx.activeFarmName}: {farmCtx.farmFlocks.length} flock(s), {farmCtx.liveBirds.toLocaleString()} live birds
                            </Caption1>
                          </div>
                          <Badge appearance="filled" color="success">{grant.status}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* TAB 2: Farmer Consent Management & Data-Sharing History */}
        {activeTab === 'consent' && (
          <div className="fc-body-pad">
            <SectionHeading
              title="Farmer Consent Management — Pending Access Requests"
              icon={<ShieldCheckmarkRegular />}
              action={
                <Button size="small" appearance="outline" onClick={() => navigate('/traceability')}>
                  Create Custom Grant in FarmTrust
                </Button>
              }
            />
            {!canApproveConsent && (
              <MessageBar intent="info">
                <MessageBarBody>
                  Only the Farm Owner / authorized farmer roles can approve or revoke farm data consents. You are viewing read-only consent summaries.
                </MessageBarBody>
              </MessageBar>
            )}

            <div className="record-list">
              {connect.accessRequests.map((req) => (
                <Card key={req.id} className="panel-card">
                  <div className="split-row wrap-row">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong>{req.organizationName}</strong>
                        <Badge appearance="outline">{INSTITUTION_CATEGORY_LABELS[req.organizationCategory]}</Badge>
                        <Badge
                          appearance="filled"
                          color={req.status === 'approved' ? 'success' : req.status === 'rejected' ? 'danger' : 'warning'}
                        >
                          {req.status}
                        </Badge>
                      </div>
                      <Body1 style={{ marginTop: 4 }}>{req.purpose}</Body1>
                      <Caption1 style={{ display: 'block', marginTop: 4 }}>
                        Requested data: {req.dataCategories.map((c) => DATA_CATEGORY_LABELS[c]).join(', ')} · Window: {req.requestedDurationDays} day(s) · Requested {req.requestedAt}
                      </Caption1>
                      {req.decidedBy && (
                        <Caption1 style={{ display: 'block', color: '#15803d' }}>
                          Decision by {req.decidedBy} · {req.decidedAt}
                        </Caption1>
                      )}
                    </div>
                    {canApproveConsent && req.status === 'pending' && (
                      <div className="inline-actions">
                        <Button
                          size="small"
                          appearance="primary"
                          icon={<CheckmarkRegular />}
                          onClick={() => {
                            setApproveTarget(req);
                            setConsentDays(String(req.requestedDurationDays));
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          size="small"
                          appearance="secondary"
                          icon={<DismissRegular />}
                          onClick={() => decideConsentRequest(req, 'rejected')}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>

            <SectionHeading
              title="Active & Revoked Data-Sharing Grants"
              icon={<PeopleRegular />}
            />
            <div className="fc-table-wrap">
              <Table aria-label="Farmer data sharing grants">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Partner Organization</TableHeaderCell>
                    <TableHeaderCell>Data Categories</TableHeaderCell>
                    <TableHeaderCell>Purpose</TableHeaderCell>
                    <TableHeaderCell>Window / Expiry</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Control</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.disclosures.map((grant) => (
                    <TableRow key={grant.id}>
                      <TableCell><strong>{grant.partner}</strong></TableCell>
                      <TableCell>{grant.record}</TableCell>
                      <TableCell>{grant.purpose}</TableCell>
                      <TableCell>{grant.expiresAt ?? `${grant.durationDays ?? 30}d`} · {grant.createdAt}</TableCell>
                      <TableCell>
                        <Badge appearance="tint" color={grant.status === 'Revoked' ? 'danger' : 'success'}>
                          {grant.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {grant.status !== 'Revoked' && canRevokeConsent ? (
                          <Button size="small" appearance="subtle" icon={<DismissRegular />} onClick={() => revokeDisclosure(grant)}>
                            Revoke Access
                          </Button>
                        ) : (
                          <Caption1>Locked / Revoked</Caption1>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <SectionHeading
              title="Data-Sharing Audit History"
              icon={<HistoryRegular />}
            />
            <div className="record-list">
              {connectAuditEvents.slice(0, 8).map((evt) => (
                <div className="record-row record-row--compact" key={evt.id}>
                  <div className="record-row__icon"><HistoryRegular /></div>
                  <div className="record-row__main">
                    <strong>{evt.action}</strong>
                    <Caption1>{evt.detail}</Caption1>
                    <Caption1>{evt.occurredAt}</Caption1>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: API Integration Centre & Integration Monitoring */}
        {activeTab === 'integrations' && (
          <div className="fc-body-pad">
            <SectionHeading
              title="API Integration Centre & System Connectors"
              icon={<PlugConnectedRegular />}
            />
            <MessageBar intent="info">
              <MessageBarBody>
                Integrations labeled <strong>Sandbox</strong> or <strong>Simulated integration</strong> simulate API request routing locally while awaiting Stage 7 live Huawei Cloud APIG &amp; PostgreSQL gateway endpoints.
              </MessageBarBody>
            </MessageBar>

            <div className="fc-table-wrap">
              <Table className="fc-openapi-table" aria-label="Partner API connectors">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Partner Organization</TableHeaderCell>
                    <TableHeaderCell>Connector / Protocol</TableHeaderCell>
                    <TableHeaderCell>Environment Mode</TableHeaderCell>
                    <TableHeaderCell>API Calls</TableHeaderCell>
                    <TableHeaderCell>24h Errors</TableHeaderCell>
                    <TableHeaderCell>Governance Status</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {connect.organizations.filter((o) => o.integrationStatus !== 'Directory only' || o.verificationStatus === 'suspended').map((org) => (
                    <TableRow key={org.id}>
                      <TableCell><strong>{org.name}</strong></TableCell>
                      <TableCell><code>{org.apiConnectorType ?? 'REST Partner Adapter'}</code></TableCell>
                      <TableCell><Badge appearance="outline">{org.integrationStatus}</Badge></TableCell>
                      <TableCell>{org.usageCount ?? 0}</TableCell>
                      <TableCell>
                        <Badge appearance="tint" color={(org.errorCount24h ?? 0) > 0 ? 'danger' : 'success'}>
                          {org.errorCount24h ?? 0} errors
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className={`fc-status-pill fc-status-pill--${org.verificationStatus}`}>
                          {org.verificationStatus}
                        </span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <SectionHeading
              title="Integration Activity & Error Stream"
              icon={<HistoryRegular />}
              action={
                <div className="inline-actions">
                  <Button size="small" appearance={logFilter === 'all' ? 'primary' : 'secondary'} onClick={() => setLogFilter('all')}>
                    All Logs
                  </Button>
                  <Button size="small" appearance={logFilter === 'error' ? 'primary' : 'secondary'} onClick={() => setLogFilter('error')}>
                    Errors Only
                  </Button>
                </div>
              }
            />
            <div className="fc-table-wrap">
              <Table aria-label="API telemetry and errors">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Timestamp</TableHeaderCell>
                    <TableHeaderCell>Application</TableHeaderCell>
                    <TableHeaderCell>Endpoint</TableHeaderCell>
                    <TableHeaderCell>Status</TableHeaderCell>
                    <TableHeaderCell>Message</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell>{log.occurredAt}</TableCell>
                      <TableCell><strong>{log.appName}</strong></TableCell>
                      <TableCell><code>{log.endpoint}</code></TableCell>
                      <TableCell>
                        <Badge appearance="filled" color={log.level === 'error' ? 'danger' : 'success'}>
                          HTTP {log.statusCode}
                        </Badge>
                      </TableCell>
                      <TableCell>{log.message}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* TAB 4: Developer Workspace (Embedded Sandbox + OpenAPI Docs + Zero Secret Exposure) */}
        {activeTab === 'developer' && (
          <div className="fc-body-pad">
            <SectionHeading
              title="Developer Workspace — Sandbox Applications & OpenAPI Reference"
              icon={<CodeRegular />}
              action={
                canViewDeveloper ? (
                  <Button size="small" appearance="outline" onClick={() => navigate('/portal/developer')}>
                    Expand Full Workspace
                  </Button>
                ) : undefined
              }
            />

            <MessageBar intent="warning">
              <MessageBarBody>
                <MessageBarTitle>Zero Frontend Secret Exposure</MessageBarTitle>
                Only masked key prefixes (e.g. <code>flk_sbx_91a4••••••••</code>) are rendered here. Production signing keys remain hashed server-side behind API Gateway.
              </MessageBarBody>
            </MessageBar>

            {visibleApps.map((app) => (
              <Card key={app.id} className="panel-card">
                <CardHeader
                  header={<strong>{app.appName}</strong>}
                  description={`Owner: ${app.ownerName} · Key prefix: ${app.keyPrefix}•••••••• · Created ${app.createdAt}`}
                  action={
                    <Badge
                      appearance="tint"
                      color={app.status === 'approved' || app.status === 'sandbox_active' ? 'success' : app.status === 'pending' ? 'warning' : 'danger'}
                    >
                      {app.status.replace('_', ' ')}
                    </Badge>
                  }
                />
                <Body1>{app.description}</Body1>
                <Caption1>Requested scopes: {app.requestedScopes.join(', ')}</Caption1>
                <Caption1>
                  Approved scopes: {app.approvedScopes.length ? app.approvedScopes.join(', ') : 'Awaiting Administrator approval'}
                </Caption1>
                {canApproveDevApp && (
                  <div className="inline-actions" style={{ marginTop: 8 }}>
                    <Button size="small" appearance="primary" onClick={() => updateDevAppStatus(app, 'sandbox_active')}>Approve Sandbox</Button>
                    <Button size="small" appearance="secondary" onClick={() => updateDevAppStatus(app, 'approved')}>Approve Production</Button>
                    <Button size="small" appearance="subtle" onClick={() => updateDevAppStatus(app, 'revoked')}>Revoke</Button>
                  </div>
                )}
              </Card>
            ))}

            {canCreateDevApp && (
              <Card className="panel-card">
                <Title3>Register New API Application (Sandbox)</Title3>
                <form className="page-form" style={{ marginTop: 10 }} onSubmit={registerDevApp}>
                  <Field label="Application name" required>
                    <Input value={devAppName} onChange={(_, d) => setDevAppName(d.value)} placeholder="e.g. FeedMill ERP Connector" />
                  </Field>
                  <Field label="Integration purpose & description" required>
                    <Textarea value={devAppDesc} onChange={(_, d) => setDevAppDesc(d.value)} />
                  </Field>
                  <Field label="Requested API scopes">
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                      {AVAILABLE_API_SCOPES.map((sc) => (
                        <Checkbox
                          key={sc}
                          checked={devScopes.includes(sc)}
                          onChange={(_, d) =>
                            setDevScopes((prev) =>
                              d.checked === true ? Array.from(new Set([...prev, sc])) : prev.filter((item) => item !== sc),
                            )
                          }
                          label={sc}
                        />
                      ))}
                    </div>
                  </Field>
                  <Button type="submit" appearance="primary" icon={<AddRegular />}>Submit Integration Request</Button>
                </form>
              </Card>
            )}

            <SectionHeading title="OpenAPI Endpoint Contracts" icon={<DocumentRegular />} />
            <div className="fc-table-wrap">
              <Table className="fc-openapi-table" aria-label="FLOCKORA OpenAPI endpoints">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell style={{ width: '10%' }}>Method</TableHeaderCell>
                    <TableHeaderCell style={{ width: '32%' }}>Path</TableHeaderCell>
                    <TableHeaderCell style={{ width: '24%' }}>Required Scope</TableHeaderCell>
                    <TableHeaderCell style={{ width: '34%' }}>Description</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {CONNECT_API_DOCS.map((ep) => (
                    <TableRow key={ep.path}>
                      <TableCell><Badge appearance="outline">{ep.method}</Badge></TableCell>
                      <TableCell><code>{ep.path}</code></TableCell>
                      <TableCell><code>{ep.scope}</code></TableCell>
                      <TableCell>{ep.desc}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* TAB 5: Verification Centre (5 States) & Partnership Collaboration Proposals */}
        {activeTab === 'verification' && (
          <div className="fc-body-pad">
            <SectionHeading
              title="Verification Centre — Registered, Pending, Verified, Connected & Suspended"
              icon={<ShieldCheckmarkRegular />}
            />

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              {(
                [
                  { id: 'all', label: `All (${connect.organizations.length})` },
                  { id: 'registered', label: `Registered (${verificationCounts.registered})` },
                  { id: 'pending', label: `Pending (${verificationCounts.pending})` },
                  { id: 'verified', label: `Verified (${verificationCounts.verified})` },
                  { id: 'connected', label: `Connected (${verificationCounts.connected})` },
                  { id: 'suspended', label: `Suspended (${verificationCounts.suspended})` },
                ] as const
              ).map((stage) => (
                <Button
                  key={stage.id}
                  size="small"
                  appearance={verificationFilter === stage.id ? 'primary' : 'outline'}
                  onClick={() => setVerificationFilter(stage.id)}
                >
                  {stage.label}
                </Button>
              ))}
            </div>

            <div className="fc-table-wrap">
              <Table aria-label="Partner Verification Lifecycle">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Organization</TableHeaderCell>
                    <TableHeaderCell>Category</TableHeaderCell>
                    <TableHeaderCell>Verification Stage</TableHeaderCell>
                    <TableHeaderCell>Integration Mode</TableHeaderCell>
                    <TableHeaderCell>Lifecycle Controls</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {verificationFilteredOrgs.map((org) => (
                    <TableRow key={org.id}>
                      <TableCell>
                        <strong>{org.name}</strong>
                        <Caption1 style={{ display: 'block' }}>{org.contactEmail}</Caption1>
                      </TableCell>
                      <TableCell>{INSTITUTION_CATEGORY_LABELS[org.category]}</TableCell>
                      <TableCell>
                        <span className={`fc-status-pill fc-status-pill--${org.verificationStatus}`}>
                          {org.verificationStatus}
                        </span>
                      </TableCell>
                      <TableCell>{org.integrationStatus}</TableCell>
                      <TableCell>
                        {canApproveOrg ? (
                          <div className="inline-actions">
                            {org.verificationStatus === 'registered' && (
                              <Button size="small" appearance="secondary" onClick={() => updateOrganizationVerification(org, 'pending', 'Directory only')}>
                                Move to Pending
                              </Button>
                            )}
                            {(org.verificationStatus === 'pending' || org.verificationStatus === 'registered' || org.verificationStatus === 'suspended') && (
                              <Button size="small" appearance="primary" onClick={() => updateOrganizationVerification(org, 'verified', 'Simulated integration')}>
                                Approve Verified
                              </Button>
                            )}
                            {org.verificationStatus === 'verified' && (
                              <Button size="small" appearance="primary" onClick={() => updateOrganizationVerification(org, 'connected', 'Sandbox')}>
                                Activate Connected
                              </Button>
                            )}
                            {org.verificationStatus !== 'suspended' && (
                              <Button size="small" appearance="subtle" onClick={() => updateOrganizationVerification(org, 'suspended', 'Directory only')}>
                                Suspend
                              </Button>
                            )}
                          </div>
                        ) : (
                          <Caption1>Administrator review required</Caption1>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <SectionHeading
              title="Partnership & Collaboration Proposals"
              icon={<ContactCardRegular />}
            />
            {state.partnerRequests.length === 0 ? (
              <Body1>No collaboration proposals submitted yet. Use &ldquo;Request&rdquo; on any organization in the Directory tab.</Body1>
            ) : (
              <div className="record-list">
                {state.partnerRequests.slice(0, 8).map((request) => (
                  <div className="record-row record-row--compact" key={request.id}>
                    <div className="record-row__icon"><ContactCardRegular /></div>
                    <div className="record-row__main">
                      <strong>{request.partner}</strong>
                      <Caption1>{request.request}</Caption1>
                      <Caption1>{request.requestedAt} · {request.status}</Caption1>
                    </div>
                    <Badge appearance="tint" color="informative">Simulated proposal</Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Modals */}
      <AppDialog
        open={selectedOrg !== null}
        title={`Partnership Proposal / Simulated Request · ${selectedOrg?.name ?? ''}`}
        description="Submits a collaboration or connection proposal locally. No farmer data is shared without explicit consent."
        onClose={() => { setSelectedOrg(null); setError(''); }}
        actions={<></>}
      >
        {selectedOrg ? (
          <form className="dialog-form" onSubmit={submitConnectionRequest}>
            <Caption1>Verification: <strong>{selectedOrg.verificationStatus}</strong> · Integration: <strong>{selectedOrg.integrationStatus}</strong></Caption1>
            {selectedOrg.independentDecisionNote ? (
              <Badge appearance="tint" color="warning">{selectedOrg.independentDecisionNote}</Badge>
            ) : null}
            <Field label="Proposal / Request purpose" required>
              <Textarea value={requestText} onChange={(_, d) => setRequestText(d.value)} />
            </Field>
            <Checkbox
              checked={consent}
              onChange={(_, d) => setConsent(d.checked === true)}
              label="I understand this logs a local proposal only; farm records remain protected behind Consent Management."
            />
            {error ? <FormError>{error}</FormError> : null}
            <div className="dialog-actions">
              <Button appearance="secondary" type="button" onClick={() => setSelectedOrg(null)}>Cancel</Button>
              <Button appearance="primary" type="submit">Submit Proposal</Button>
            </div>
          </form>
        ) : null}
      </AppDialog>

      <AppDialog
        open={approveTarget !== null}
        title={`Approve Scoped Data Consent · ${approveTarget?.organizationName ?? ''}`}
        description="Select access duration. You can revoke this consent anytime."
        onClose={() => setApproveTarget(null)}
        confirmLabel="Approve Scoped Consent"
        onConfirm={() => {
          if (approveTarget) decideConsentRequest(approveTarget, 'approved');
        }}
      >
        {approveTarget && (
          <div className="dialog-form">
            <Body1><strong>Purpose:</strong> {approveTarget.purpose}</Body1>
            <Caption1>
              Categories: {approveTarget.dataCategories.map((c) => DATA_CATEGORY_LABELS[c]).join(', ')}
            </Caption1>
            <Field label="Access window (days)">
              <Input type="number" min={1} max={365} value={consentDays} onChange={(_, d) => setConsentDays(d.value)} />
            </Field>
          </div>
        )}
      </AppDialog>

      <AppDialog
        open={registerOpen}
        title="Register Institutional Organization"
        description="Submitted organizations enter Pending verification status until reviewed by a Platform Administrator, with zero automatic access to farmer records."
        onClose={() => { setRegisterOpen(false); setError(''); }}
        actions={<></>}
      >
        <form className="dialog-form" onSubmit={registerInstitution}>
          <Field label="Organization name" required><Input value={orgName} onChange={(_, d) => setOrgName(d.value)} /></Field>
          <Field label="Category" required>
            <Dropdown
              value={INSTITUTION_CATEGORY_LABELS[orgCategory]}
              selectedOptions={[orgCategory]}
              onOptionSelect={(_, d) => {
                if (d.optionValue) setOrgCategory(d.optionValue as InstitutionCategory);
              }}
            >
              {(Object.keys(INSTITUTION_CATEGORY_LABELS) as InstitutionCategory[]).map((cat) => (
                <Option key={cat} value={cat} text={INSTITUTION_CATEGORY_LABELS[cat]}>
                  {INSTITUTION_CATEGORY_LABELS[cat]}
                </Option>
              ))}
            </Dropdown>
          </Field>
          <Field label="Service description" required><Textarea value={orgDesc} onChange={(_, d) => setOrgDesc(d.value)} /></Field>
          <div className="filters-row">
            <Field label="Contact email" required><Input type="email" value={orgEmail} onChange={(_, d) => setOrgEmail(d.value)} /></Field>
            <Field label="Contact phone"><Input value={orgPhone} onChange={(_, d) => setOrgPhone(d.value)} /></Field>
          </div>
          <Field label="Service locations (comma-separated)"><Input value={orgLocations} onChange={(_, d) => setOrgLocations(d.value)} /></Field>
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions">
            <Button appearance="secondary" type="button" onClick={() => setRegisterOpen(false)}>Cancel</Button>
            <Button appearance="primary" type="submit">Submit for Verification</Button>
          </div>
        </form>
      </AppDialog>
      <ValueChainStrip />
    </div>
  );
}
