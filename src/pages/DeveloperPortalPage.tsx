import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Checkbox,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Tab,
  TabList,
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
  CodeRegular,
  DocumentRegular,
  HistoryRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DeveloperApp } from '../api/types';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type DevTab = 'docs' | 'apps' | 'logs';

const AVAILABLE_SCOPES = [
  'read:farm_records',
  'read:poultry_houses',
  'read:egg_ledger',
  'write:sensor_telemetry',
  'read:vision_sessions',
  'read:herbal_approved',
];

const API_ENDPOINTS = [
  { method: 'POST', path: '/api/v1/auth/login', scope: 'Public', desc: 'Authenticate user and retrieve JWT + active portal context.' },
  { method: 'GET', path: '/api/v1/farms/:farmId/flocks', scope: 'read:farm_records', desc: 'List flock inventory scoped by consent or ownership.' },
  { method: 'GET', path: '/api/v1/farms/:farmId/eggs', scope: 'read:egg_ledger', desc: 'Retrieve reconciled egg ledger batches.' },
  { method: 'POST', path: '/cv/v1/flock/analyze', scope: 'write:vision_sessions', desc: 'Submit recorded video to Python FastAPI Flock Vision pipeline.' },
  { method: 'POST', path: '/cv/v1/egg/analyze', scope: 'write:vision_sessions', desc: 'Submit video with collection zone & line-crossing coordinates.' },
  { method: 'POST', path: '/api/v1/localvoice/ask', scope: 'create:local_voice', desc: 'Query multilingual poultry knowledge grounded in approved herbal data.' },
  { method: 'GET', path: '/api/v1/herbal/records', scope: 'read:herbal_approved', desc: 'Retrieve approved herbal knowledge records.' },
  { method: 'POST', path: '/api/v1/sync/push', scope: 'Authenticated', desc: 'Idempotent offline-first batch mutation sync with conflict reporting.' },
];

export function DeveloperPortalPage() {
  const { state, dispatch } = useFarm();
  const { actor, can } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const connect = state.extension.connect ?? SEED_CONNECT_STATE;

  const canCreateApp = can('create', 'developer_integrations').allowed;
  const canApproveApp = can('approve', 'developer_integrations').allowed;

  const initialTab = (): DevTab => {
    const sec = searchParams.get('section');
    if (sec === 'docs' || sec === 'apps' || sec === 'logs') return sec;
    return 'apps';
  };

  const [activeTab, setActiveTab] = useState<DevTab>(initialTab);
  useEffect(() => {
    const sec = searchParams.get('section');
    if (sec === 'docs' || sec === 'apps' || sec === 'logs') setActiveTab(sec);
  }, [searchParams]);

  const [appName, setAppName] = useState('');
  const [appDesc, setAppDesc] = useState('');
  const [scopes, setScopes] = useState<string[]>(['read:poultry_houses']);
  const [logFilter, setLogFilter] = useState<'all' | 'error'>('all');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const visibleApps = canApproveApp
    ? connect.developerApps
    : connect.developerApps.filter((a) => a.ownerUserId === actor?.userId);

  const visibleLogs = connect.developerLogs.filter(
    (log) => (logFilter === 'all' || log.level === 'error') && (canApproveApp || visibleApps.some((a) => a.id === log.appId)),
  );

  const toggleScope = (scope: string, checked: boolean) => {
    setScopes((prev) => (checked ? Array.from(new Set([...prev, scope])) : prev.filter((s) => s !== scope)));
  };

  const registerApp = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!appName.trim() || !appDesc.trim() || scopes.length === 0) {
      setError('Enter an application name, description, and at least one API scope.');
      return;
    }
    const appId = makeRecordId('app');
    const prefix = `flk_dev_${Math.random().toString(36).slice(2, 6)}`;
    const app: DeveloperApp = {
      id: appId,
      ownerUserId: actor?.userId ?? 'unknown',
      ownerName: actor?.fullName ?? 'Developer',
      appName: appName.trim(),
      description: appDesc.trim(),
      requestedScopes: scopes,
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
        message: `Registered integration request (${prefix}...) awaiting Administrator scope approval.`,
        occurredAt: `Today · ${currentTimeLabel()}`,
      },
      audit: makeAudit('Developer app registered', `${app.appName} (${scopes.join(', ')})`),
    });
    setAppName('');
    setAppDesc('');
    setError('');
    setFeedback(`Application "${app.appName}" submitted. No secret credentials are generated or exposed in frontend code.`);
  };

  const updateAppStatus = (app: DeveloperApp, status: DeveloperApp['status']) => {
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
        message: `Application status changed to ${status} by ${actor?.fullName ?? 'Admin'}.`,
        occurredAt: `Today · ${currentTimeLabel()}`,
      },
      audit: makeAudit('Developer app status updated', `${app.appName} -> ${status}`),
    });
    setFeedback(`${app.appName} status updated to ${status}.`);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="STAGE 6 · FLOCKORA DEVELOPER PORTAL"
        title="Developer Integration Workspace"
        description="Explore FLOCKORA OpenAPI contracts, register integration applications, inspect scope permissions, and monitor activity & error logs."
      />

      <HeroPanel
        eyebrow="API SANDBOX & INTEGRATION GOVERNANCE"
        title="Scoped APIs with zero frontend credential exposure."
        description="Applications access only farmer-consented and admin-approved scopes. API secrets are issued and hashed server-side in Stage 7."
        heroImage="images/server-shield.jpg"
        statusLabel={`${visibleApps.length} Apps`}
        statusDetail="Zero exposed secrets"
        primaryAction={<Button appearance="primary" icon={<CodeRegular />} onClick={() => { setActiveTab('apps'); setSearchParams({ section: 'apps' }); }}>My Applications</Button>}
        secondaryAction={<Button appearance="secondary" icon={<DocumentRegular />} onClick={() => { setActiveTab('docs'); setSearchParams({ section: 'docs' }); }}>API Documentation</Button>}
      />

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Credential Security Policy</MessageBarTitle>
          Frontend code never stores, computes, or exposes API secret keys or OAuth client secrets. Only non-secret key prefixes (e.g. <code>flk_sbx_...</code>) are displayed here.
        </MessageBarBody>
      </MessageBar>

      {error ? <FormError>{error}</FormError> : null}
      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      <Card className="content-card">
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => {
            const next = d.value as DevTab;
            setActiveTab(next);
            setSearchParams({ section: next });
          }}
          className="page-tabs"
        >
          <Tab value="apps" icon={<CodeRegular />}>Applications &amp; Permissions <Badge appearance="tint">{visibleApps.length}</Badge></Tab>
          <Tab value="docs" icon={<DocumentRegular />}>API Documentation</Tab>
          <Tab value="logs" icon={<HistoryRegular />}>Activity &amp; Error Logs <Badge appearance="tint">{visibleLogs.length}</Badge></Tab>
        </TabList>

        {activeTab === 'apps' ? (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Registered Integration Applications" icon={<ShieldCheckmarkRegular />} />}
              description="Developers see only their own integration apps; Platform Administrators review and approve scopes."
            />
            {visibleApps.map((app) => (
              <Card key={app.id} className="content-card">
                <div className="row-title">
                  <Title3>{app.appName}</Title3>
                  <Badge appearance="tint" color={app.status === 'approved' || app.status === 'sandbox_active' ? 'success' : app.status === 'pending' ? 'warning' : 'danger'}>
                    {app.status.replace('_', ' ')}
                  </Badge>
                </div>
                <Caption1>Owner: {app.ownerName} · Key prefix: <code>{app.keyPrefix}••••••••</code> · Created {app.createdAt}</Caption1>
                <Body1 style={{ marginTop: 6 }}>{app.description}</Body1>
                <Caption1>Requested scopes: {app.requestedScopes.join(', ')}</Caption1>
                <Caption1>Approved scopes: {app.approvedScopes.length ? app.approvedScopes.join(', ') : 'Pending Administrator approval'}</Caption1>
                {canApproveApp ? (
                  <div className="hero-actions" style={{ marginTop: 8 }}>
                    <Button size="small" appearance="primary" onClick={() => updateAppStatus(app, 'sandbox_active')}>Approve Sandbox</Button>
                    <Button size="small" appearance="secondary" onClick={() => updateAppStatus(app, 'approved')}>Approve Production</Button>
                    <Button size="small" appearance="subtle" onClick={() => updateAppStatus(app, 'revoked')}>Revoke</Button>
                  </div>
                ) : null}
              </Card>
            ))}

            {canCreateApp ? (
              <Card className="content-card">
                <Title3>Register New Integration Application</Title3>
                <form className="page-form" style={{ marginTop: 10 }} onSubmit={registerApp}>
                  <Field label="Application name" required><Input value={appName} onChange={(_, d) => setAppName(d.value)} placeholder="e.g. FeedMill ERP Connector" /></Field>
                  <Field label="Integration purpose & description" required><Textarea value={appDesc} onChange={(_, d) => setAppDesc(d.value)} /></Field>
                  <Field label="Requested API permissions">
                    <div className="record-list">
                      {AVAILABLE_SCOPES.map((sc) => (
                        <Checkbox key={sc} checked={scopes.includes(sc)} onChange={(_, d) => toggleScope(sc, d.checked === true)} label={sc} />
                      ))}
                    </div>
                  </Field>
                  <Button type="submit" appearance="primary" icon={<AddRegular />}>Submit Integration Request</Button>
                </form>
              </Card>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'docs' ? (
          <div style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="OpenAPI 3.1 Endpoint Reference" icon={<DocumentRegular />} />}
              description="Documented REST & WebSocket interfaces documented in docs/API_CONTRACTS.md."
            />
            <div className="table-scroll">
              <Table aria-label="FLOCKORA API endpoints">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Method</TableHeaderCell>
                    <TableHeaderCell>Endpoint</TableHeaderCell>
                    <TableHeaderCell>Required Scope</TableHeaderCell>
                    <TableHeaderCell>Description</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {API_ENDPOINTS.map((ep) => (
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
        ) : null}

        {activeTab === 'logs' ? (
          <div style={{ marginTop: 14 }}>
            <CardHeader
              header={<SectionHeading title="Developer Activity & Error Logs" icon={<HistoryRegular />} />}
              description="Simulated sandbox telemetry & authorization logs pending Stage 7 backend gateway."
            />
            <div className="hero-actions" style={{ marginBottom: 10 }}>
              <Button appearance={logFilter === 'all' ? 'primary' : 'secondary'} onClick={() => setLogFilter('all')}>All logs</Button>
              <Button appearance={logFilter === 'error' ? 'primary' : 'secondary'} onClick={() => setLogFilter('error')}>Errors only</Button>
            </div>
            <div className="audit-timeline">
              {visibleLogs.map((log) => (
                <div className="audit-row" key={log.id}>
                  <span className="audit-marker"><CodeRegular /></span>
                  <div>
                    <strong>
                      {log.appName} · <code>{log.endpoint}</code>{' '}
                      <Badge appearance="tint" color={log.level === 'error' ? 'danger' : 'success'}>HTTP {log.statusCode}</Badge>
                    </strong>
                    <Caption1>{log.message}</Caption1>
                  </div>
                  <Caption1>{log.occurredAt}</Caption1>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </Card>
    </div>
  );
}
