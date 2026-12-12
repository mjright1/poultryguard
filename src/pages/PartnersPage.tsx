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
  Tab,
  TabList,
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
  DocumentRegular,
  FoodRegular,
  PeopleRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type {
  InstitutionalOrg,
  InstitutionCategory,
  InstitutionIntegrationStatus,
  PartnerRequest,
  SyncItem,
} from '../api/types';
import { INSTITUTION_CATEGORY_LABELS, SEED_CONNECT_STATE } from '../connect/connectSeed';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, FormError, SectionHeading, ValueChainStrip } from '../components/PagePrimitives';

type DirectoryFilter = 'all' | 'finance' | 'supply' | 'vet_lab' | 'public_research' | 'tech';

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

export function PartnersPage() {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const { actor, can } = useAuth();
  const language = state.settings.language;
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const previewState = usePreviewState();

  const connect = state.extension.connect ?? SEED_CONNECT_STATE;
  const canApproveOrg = can('approve', 'partner_directory').allowed;
  const canAccessDeveloper = can('view', 'developer_integrations').allowed;

  const [filter, setFilter] = useState<DirectoryFilter>('all');
  useEffect(() => {
    const f = searchParams.get('filter');
    if (f === 'supply' || f === 'finance' || f === 'vet_lab' || f === 'public_research' || f === 'tech' || f === 'all') {
      setFilter(f);
    }
  }, [searchParams]);
  const [selectedOrg, setSelectedOrg] = useState<InstitutionalOrg | null>(null);
  const [requestText, setRequestText] = useState('');
  const [consent, setConsent] = useState(false);

  // Institutional registration modal
  const [registerOpen, setRegisterOpen] = useState(false);
  const [orgName, setOrgName] = useState('');
  const [orgCategory, setOrgCategory] = useState<InstitutionCategory>('sacco');
  const [orgDesc, setOrgDesc] = useState('');
  const [orgEmail, setOrgEmail] = useState('');
  const [orgPhone, setOrgPhone] = useState('');
  const [orgLocations, setOrgLocations] = useState('Kampala, Wakiso');

  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const visibleOrgs = useMemo(
    () => connect.organizations.filter((item) => matchesFilter(item, filter)),
    [connect.organizations, filter],
  );

  const submitConnectionRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedOrg || !consent || !requestText.trim()) {
      setError('Add a request purpose and explicitly authorize this simulated connection request.');
      return;
    }
    const request: PartnerRequest = {
      id: makeRecordId('request'),
      partner: selectedOrg.name,
      request: requestText.trim(),
      requestedAt: 'Today · just now',
      status: 'Simulated request created',
    };
    const queueItem: SyncItem | null = state.settings.offlineMode
      ? {
          id: makeRecordId('sync'),
          record: `Partner request · ${selectedOrg.name}`,
          detail: requestText.trim(),
          queuedAt: new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()),
          status: 'Queued',
          conflict: null,
          resolution: null,
        }
      : null;
    dispatch({ type: 'partner-request', request, queueItem });
    setConfirmation(`Simulated local connection request saved for ${selectedOrg.name}. No external institution was contacted and no records were shared.`);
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
      registeredByUserId: actor?.userId,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    dispatch({
      type: 'register-organization',
      organization,
      audit: makeAudit('Institution registered', `${organization.name} (${organization.category}) -> pending verification`),
    });
    setRegisterOpen(false);
    setOrgName('');
    setOrgDesc('');
    setOrgEmail('');
    setOrgPhone('');
    setError('');
    setConfirmation(`${organization.name} registered in Pending verification status.`);
  };

  const verifyOrganization = (org: InstitutionalOrg, verificationStatus: 'verified' | 'suspended', integrationStatus: InstitutionIntegrationStatus) => {
    dispatch({
      type: 'update-organization-status',
      organizationId: org.id,
      verificationStatus,
      integrationStatus,
      audit: makeAudit('Institution status updated', `${org.name} -> ${verificationStatus} / ${integrationStatus}`),
    });
    setConfirmation(`${org.name} updated to ${verificationStatus} (${integrationStatus}).`);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="STAGE 6 · FLOCKORA CONNECT"
        title={t(language, 'partners')}
        description="Institutional directory, verification workflow, clearly labeled simulated integrations, and farmer-controlled data sharing."
        action={
          <div className="page-title__actions">
            <Button appearance="secondary" icon={<AddRegular />} onClick={() => { setRegisterOpen(true); setError(''); }}>
              Register Institution
            </Button>
            {canAccessDeveloper ? (
              <Button appearance="secondary" icon={<CodeRegular />} onClick={() => navigate('/portal/developer')}>
                Developer Workspace
              </Button>
            ) : null}
            <Button appearance="primary" icon={<ShieldCheckmarkRegular />} onClick={() => navigate('/traceability')}>
              {t(language, 'manageAccess')}
            </Button>
          </div>
        }
      />

      <HeroPanel
        eyebrow="INSTITUTIONAL CONNECTION LAYER · YOU’RE IN CONTROL"
        title="Verified organizations, explicit consent, independent decisions."
        description="Browse government agencies, banks, SACCOs, insurers, buyers, hatcheries, feed suppliers, vets, labs, research institutions, NGOs, and tech providers."
        statusLabel={`${connect.organizations.length} Institutions`}
        statusDetail={`${connect.accessRequests.filter((r) => r.status === 'pending').length} pending consent requests · Verified Production: ${farmCtx.activeFarmName} (${farmCtx.liveBirds.toLocaleString()} birds)`}
        primaryAction={<Button appearance="primary" icon={<PeopleRegular />} onClick={() => navigate('/traceability')}>{t(language, 'manageAccess')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<ArrowRightRegular />} onClick={() => setRegisterOpen(true)}>Register Organization</Button>}
      />

      <section className="metric-grid" aria-label="Institutional Connect metrics">
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Directory Partners</span>
            <strong className="kpi-stat-value">{connect.organizations.length}</strong>
            <span className="kpi-stat-delta kpi-delta--green">{connect.organizations.filter((o) => o.verificationStatus === 'verified').length} verified</span>
          </div>
        </Card>
        <Card className="kpi-stat-card" onClick={() => navigate('/traceability')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Consent Requests</span>
            <strong className="kpi-stat-value">{connect.accessRequests.length}</strong>
            <span className="kpi-stat-delta kpi-delta--amber">Farmer controlled</span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Active Data Grants</span>
            <strong className="kpi-stat-value">{state.disclosures.filter((d) => d.status !== 'Revoked').length}</strong>
            <span className="kpi-stat-delta kpi-delta--blue">Scoped disclosures</span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Saved Requests</span>
            <strong className="kpi-stat-value">{state.partnerRequests.length}</strong>
            <span className="kpi-stat-delta kpi-delta--muted">Local review log</span>
          </div>
        </Card>
      </section>

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Simulated Integrations &amp; Independent Financial Decisions</MessageBarTitle>
          Organizations labeled <strong>Simulated integration</strong> or <strong>Directory only</strong> do not transmit live external data. Financial institutions and insurers independently assess applications — FLOCKORA never auto-approves loans or guarantees financing.
        </MessageBarBody>
      </MessageBar>

      {confirmation ? <div className="inline-success" role="status">{confirmation}</div> : null}

      <Card className="content-card">
        <div className="panel-color-bar panel-color-bar--orange">
          <span>{t(language, 'partnerDirectory')} · Verified Stakeholder Ecosystem</span>
          <Badge appearance="filled" color="success">{visibleOrgs.length} shown</Badge>
        </div>
        <TabList
          selectedValue={filter}
          onTabSelect={(_, data) => setFilter(data.value as DirectoryFilter)}
          className="page-tabs"
          style={{ flexWrap: 'wrap' }}
          aria-label="Institutional directory filters"
        >
          <Tab value="all">All institutions <Badge appearance="tint">{connect.organizations.length}</Badge></Tab>
          <Tab value="finance">Banks, SACCOs &amp; Insurers</Tab>
          <Tab value="supply">Buyers, Hatcheries &amp; Feed</Tab>
          <Tab value="vet_lab">Vets &amp; Laboratories</Tab>
          <Tab value="public_research">Gov, Research &amp; NGOs</Tab>
          <Tab value="tech">Tech Providers</Tab>
        </TabList>

        <CardHeader
          header={<SectionHeading title={t(language, 'partnerDirectory')} icon={<BuildingRegular />} />}
          description="Every organization displays verification status, integration mode, contact info, and service locations."
        />

        <DataRegion
          state={previewState}
          title="Institutional directory"
          onRetry={() => undefined}
          emptyAction={<Button appearance="primary" onClick={() => setFilter('all')}>Show all institutions</Button>}
          emptyMessage="No institutions in this filter"
        >
          <div className="partner-grid">
            {visibleOrgs.map((org) => (
              <Card className="partner-card" key={org.id}>
                <div className="partner-card__head">
                  <span className="partner-icon">{iconForCategory(org.category)}</span>
                  <Badge appearance="tint" color={org.verificationStatus === 'verified' ? 'success' : org.verificationStatus === 'pending' ? 'warning' : 'danger'}>
                    {org.verificationStatus}
                  </Badge>
                </div>
                <Title3>{org.name}</Title3>
                <Caption1><strong>{INSTITUTION_CATEGORY_LABELS[org.category]}</strong> · {org.serviceLocations.join(', ')}</Caption1>
                <Body1>{org.serviceDescription}</Body1>
                <Caption1>Contact: {org.contactEmail} · {org.contactPhone}</Caption1>
                <div className="row-title" style={{ marginTop: 4 }}>
                  <Badge appearance="outline">{org.integrationStatus}</Badge>
                  {org.independentDecisionNote ? <Badge appearance="tint" color="warning">Independent decision</Badge> : null}
                </div>
                {org.independentDecisionNote ? <Caption1>{org.independentDecisionNote}</Caption1> : null}

                <div className="partner-card__actions">
                  <Button
                    appearance="primary"
                    onClick={() => {
                      setSelectedOrg(org);
                      setRequestText(org.serviceDescription);
                      setError('');
                      setConsent(false);
                    }}
                  >
                    Prepare request
                  </Button>
                  <Button appearance="subtle" onClick={() => navigate('/traceability')}>Data access</Button>
                  {canApproveOrg && org.verificationStatus === 'pending' ? (
                    <Button
                      size="small"
                      appearance="secondary"
                      icon={<CheckmarkRegular />}
                      onClick={() => verifyOrganization(org, 'verified', 'Simulated integration')}
                    >
                      Verify
                    </Button>
                  ) : null}
                </div>
              </Card>
            ))}
          </div>
        </DataRegion>
      </Card>

      <Card className="content-card">
        <div className="panel-color-bar panel-color-bar--green">
          <span>Recent Simulated Connection Requests</span>
          <Badge appearance="filled" color="informative">{state.partnerRequests.length} logged</Badge>
        </div>
        <CardHeader
          header={<SectionHeading title="Recent simulated connection requests" icon={<ContactCardRegular />} />}
          description="Requests saved locally for review before any external connection is made."
        />
        {state.partnerRequests.length === 0 ? (
          <Body1>No new local connection requests. Use &ldquo;Prepare request&rdquo; on any institution above.</Body1>
        ) : (
          <div className="record-list">
            {state.partnerRequests.slice(0, 5).map((request) => (
              <div className="record-row record-row--compact" key={request.id}>
                <div className="record-row__icon"><ContactCardRegular /></div>
                <div className="record-row__main">
                  <strong>{request.partner}</strong>
                  <Caption1>{request.request}</Caption1>
                  <Caption1>{request.requestedAt} · {request.status}</Caption1>
                </div>
                <Badge appearance="tint" color="informative">Simulated</Badge>
              </div>
            ))}
          </div>
        )}
      </Card>

      <AppDialog
        open={selectedOrg !== null}
        title={`Prepare simulated request · ${selectedOrg?.name ?? ''}`}
        description="Prepares a local purpose-limited request. No external partner is contacted unless an authorized live integration exists."
        onClose={() => { setSelectedOrg(null); setError(''); }}
        actions={null}
      >
        {selectedOrg ? (
          <form className="dialog-form" onSubmit={submitConnectionRequest}>
            <Caption1>Integration status: <strong>{selectedOrg.integrationStatus}</strong> · Category: {INSTITUTION_CATEGORY_LABELS[selectedOrg.category]}</Caption1>
            {selectedOrg.independentDecisionNote ? (
              <Badge appearance="tint" color="warning">{selectedOrg.independentDecisionNote}</Badge>
            ) : null}
            <Field label="Request purpose" required>
              <Textarea value={requestText} onChange={(_, d) => setRequestText(d.value)} />
            </Field>
            <Checkbox
              checked={consent}
              onChange={(_, d) => setConsent(d.checked === true)}
              label="I authorize preparing this local simulated request. Farm records are shared only via approved consents in Traceability."
            />
            {error ? <FormError>{error}</FormError> : null}
            <div className="dialog-actions">
              <Button appearance="secondary" type="button" onClick={() => setSelectedOrg(null)}>Cancel</Button>
              <Button appearance="primary" type="submit">Save simulated request</Button>
            </div>
          </form>
        ) : null}
      </AppDialog>

      <AppDialog
        open={registerOpen}
        title="Register Institutional Organization"
        description="Submitted organizations enter Pending verification status until reviewed by a Platform Administrator."
        onClose={() => { setRegisterOpen(false); setError(''); }}
        actions={null}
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
