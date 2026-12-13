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
  Option,
  Tab,
  TabList,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowRightRegular,
  CheckmarkRegular,
  DismissRegular,
  HistoryRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { DataAccessRequest, DataCategory, Disclosure } from '../api/types';
import { DATA_CATEGORY_LABELS, SEED_CONNECT_STATE } from '../connect/connectSeed';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, SectionHeading, FormError } from '../components/PagePrimitives';

type TrustTab = 'requests' | 'disclosures' | 'audit';

function computeExpiryDate(days: number): string {
  const dt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

export function TraceabilityPage() {
  const { state, dispatch } = useFarm();
  const { actor, can } = useAuth();
  const language = state.settings.language;
  const navigate = useNavigate();
  const previewState = usePreviewState();

  const connect = state.extension.connect ?? SEED_CONNECT_STATE;
  const farmCtx = resolveActiveFarmContext(state);
  const liveRecordOptions = [
    `${farmCtx.activeFarmName} Production Profile`,
    ...farmCtx.farmFlocks.map((f) => `${f.id} · ${f.breed} (${f.birds} birds)`),
    ...farmCtx.farmHouses.map((h) => `${h.name} · Environment & Water Log`),
    ...state.eggs.slice(0, 4).map((e) => `${e.id} · Egg Batch (${e.count} ${e.grade})`),
  ];
  const canApproveConsent = can('approve', 'consent_sharing').allowed;
  const canRevokeConsent = can('revoke', 'consent_sharing').allowed;

  const [activeTab, setActiveTab] = useState<TrustTab>('requests');
  const [createOpen, setCreateOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<Disclosure | null>(null);
  const [approveTarget, setApproveTarget] = useState<DataAccessRequest | null>(null);
  const [durationDays, setDurationDays] = useState('30');

  const [partner, setPartner] = useState('');
  const [record, setRecord] = useState('');
  const [purpose, setPurpose] = useState('');
  const [selectedCategories, setSelectedCategories] = useState<DataCategory[]>(['flock_summary']);
  const [disclosureDays, setDisclosureDays] = useState('30');
  const [consentChecked, setConsentChecked] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const pendingRequests = connect.accessRequests.filter((r) => r.status === 'pending');
  const activeCount = state.disclosures.filter((item) => item.status !== 'Revoked').length;

  const toggleCategory = (cat: DataCategory, checked: boolean) => {
    setSelectedCategories((prev) => (checked ? Array.from(new Set([...prev, cat])) : prev.filter((c) => c !== cat)));
  };

  const createDisclosure = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const days = Math.max(1, Number(disclosureDays) || 30);
    if (!partner || !record || !purpose.trim() || selectedCategories.length === 0 || !consentChecked) {
      setError('Choose an organization, record, purpose, at least one data category, and confirm consent.');
      return;
    }
    const disclosure: Disclosure = {
      id: makeRecordId('disclosure'),
      record,
      partner,
      purpose: purpose.trim(),
      dataCategories: selectedCategories,
      durationDays: days,
      expiresAt: computeExpiryDate(days),
      status: partner === 'Kasaana Poultry Co-op' ? 'Evidence only' : 'Purpose limited',
      createdAt: `Today · ${currentTimeLabel()}`,
    };
    dispatch({
      type: 'grant-disclosure',
      disclosure,
      audit: makeAudit('Consent granted', `${partner} · ${record} · ${days}d (${selectedCategories.join(', ')})`),
    });
    setCreateOpen(false);
    setPartner('');
    setRecord('');
    setPurpose('');
    setConsentChecked(false);
    setError('');
    setFeedback(`Consent granted to ${partner} for ${days} day(s) (expires ${disclosure.expiresAt}).`);
  };

  const approveRequest = () => {
    if (!approveTarget) return;
    const days = Math.max(1, Number(durationDays) || approveTarget.requestedDurationDays);
    const expiresAt = computeExpiryDate(days);
    const disclosure: Disclosure = {
      id: makeRecordId('disclosure'),
      record: approveTarget.dataCategories.map((c) => DATA_CATEGORY_LABELS[c]).join(', '),
      partner: approveTarget.organizationName,
      purpose: approveTarget.purpose,
      dataCategories: approveTarget.dataCategories,
      durationDays: days,
      expiresAt,
      status: 'Purpose limited',
      createdAt: `Today · ${currentTimeLabel()}`,
    };
    dispatch({
      type: 'decide-access-request',
      requestId: approveTarget.id,
      decision: 'approved',
      disclosure,
      decidedBy: actor?.fullName ?? state.settings.profileName,
      decidedAt: `Today · ${currentTimeLabel()}`,
      audit: makeAudit('Access request approved', `${approveTarget.organizationName} · ${days}d · expires ${expiresAt}`),
    });
    setFeedback(`Approved ${approveTarget.organizationName} access for ${days} day(s).`);
    setApproveTarget(null);
  };

  const rejectRequest = (req: DataAccessRequest) => {
    dispatch({
      type: 'decide-access-request',
      requestId: req.id,
      decision: 'rejected',
      decidedBy: actor?.fullName ?? state.settings.profileName,
      decidedAt: `Today · ${currentTimeLabel()}`,
      audit: makeAudit('Access request rejected', `${req.organizationName} · ${req.purpose}`),
    });
    setFeedback(`Rejected access request from ${req.organizationName}.`);
  };

  const revokeDisclosure = () => {
    if (!revokeTarget) return;
    dispatch({
      type: 'revoke-disclosure',
      disclosureId: revokeTarget.id,
      audit: makeAudit('Consent revoked', `${revokeTarget.partner} · ${revokeTarget.record}`),
    });
    setFeedback(`Revoked access for ${revokeTarget.partner}.`);
    setRevokeTarget(null);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="STAGE 6 · FARMER-CONTROLLED DATA SHARING"
        title={t(language, 'traceability')}
        description="Inspect incoming institutional access requests, approve with explicit duration & data-category limits, or revoke permissions anytime."
        action={
          <div className="page-title__actions">
            <Button appearance="secondary" icon={<ArrowRightRegular />} onClick={() => navigate('/partners')}>{t(language, 'managePartners')}</Button>
            {canApproveConsent ? (
              <Button appearance="primary" icon={<AddRegular />} onClick={() => setCreateOpen(true)}>{t(language, 'newDisclosure')}</Button>
            ) : null}
          </div>
        }
      />

      <HeroPanel
        eyebrow="CONSENT LEDGER · PURPOSE & DURATION BOUND"
        title="Every data share requires your explicit consent."
        description="Each permission names the exact organization, stated purpose, authorized data categories, and expiration duration."
        heroImage="images/card-connect.jpg"
        statusLabel={`${activeCount} Active Grants`}
        statusDetail={`${pendingRequests.length} pending requests`}
        primaryAction={canApproveConsent ? <Button appearance="primary" icon={<AddRegular />} onClick={() => setCreateOpen(true)}>{t(language, 'newDisclosure')}</Button> : undefined}
        secondaryAction={<Button appearance="secondary" icon={<HistoryRegular />} onClick={() => setActiveTab('audit')}>{t(language, 'auditHistory')}</Button>}
      />

      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      <div className="gov-stat-cards">
        <Card className="gov-stat-card" onClick={() => setActiveTab('disclosures')} style={{ cursor: 'pointer' }}>
          <span className="gov-floating-icon" aria-hidden="true"><ShieldCheckmarkRegular /></span>
          <span className="gov-stat-label">ACTIVE PERMISSIONS</span>
          <strong className="gov-stat-num">{activeCount}</strong>
        </Card>
        <Card className="gov-stat-card" onClick={() => setActiveTab('requests')} style={{ cursor: 'pointer' }}>
          <span className="gov-floating-icon gov-floating-icon--amber" aria-hidden="true"><WarningRegular /></span>
          <span className="gov-stat-label">PENDING REQUESTS</span>
          <strong className="gov-stat-num">{pendingRequests.length}</strong>
        </Card>
        <Card className="gov-stat-card" onClick={() => setActiveTab('audit')} style={{ cursor: 'pointer' }}>
          <span className="gov-floating-icon gov-floating-icon--slate" aria-hidden="true"><HistoryRegular /></span>
          <span className="gov-stat-label">CONSENT AUDIT EVENTS</span>
          <strong className="gov-stat-num">{state.audit.length}</strong>
        </Card>
      </div>

      <div className="content-grid content-grid--trust">
        <Card className="trust-summary content-card">
          <div className="panel-color-bar panel-color-bar--green">
            <span>Farmer Consent Summary</span>
            <Badge appearance="filled" color="success">{activeCount} active</Badge>
          </div>
          <CardHeader header={<SectionHeading title="Sharing at a glance" icon={<ShieldCheckmarkRegular />} />} description="Active & pending consents" />
          <div className="metric-value">{activeCount}</div>
          <Caption1>Active institutional permissions · {pendingRequests.length} pending request(s)</Caption1>
          <div className="safeguard-list">
            <div><ShieldCheckmarkRegular /><span>Data categories scoped per request</span></div>
            <div><ShieldCheckmarkRegular /><span>Explicit expiration duration enforced</span></div>
            <div><ShieldCheckmarkRegular /><span>Instant revocation logged to audit trail</span></div>
          </div>
          <div className="notice-card notice-card--info">
            <WarningRegular />
            <Body1>Financial institutions independently evaluate creditworthiness; sharing records never guarantees financing.</Body1>
          </div>
        </Card>

        <Card className="content-card">
          <div className="panel-color-bar panel-color-bar--orange">
            <span>Institutional Access Requests &amp; Audit Trail</span>
            <Badge appearance="filled" color="warning">{pendingRequests.length} pending</Badge>
          </div>
          <TabList selectedValue={activeTab} onTabSelect={(_, data) => setActiveTab(data.value as TrustTab)} className="page-tabs">
            <Tab value="requests" icon={<WarningRegular />}>Access Requests <Badge appearance="tint">{pendingRequests.length}</Badge></Tab>
            <Tab value="disclosures" icon={<ShieldCheckmarkRegular />}>Active Permissions <Badge appearance="tint">{state.disclosures.length}</Badge></Tab>
            <Tab value="audit" icon={<HistoryRegular />}>{t(language, 'auditHistory')}</Tab>
          </TabList>

          {activeTab === 'requests' ? (
            <div className="record-list" style={{ marginTop: 14 }}>
              <CardHeader
                header={<SectionHeading title="Incoming Organization Access Requests" icon={<ShieldCheckmarkRegular />} />}
                description="Review what information is requested, why, and for how many days before deciding."
              />
              {connect.accessRequests.map((req) => (
                <Card key={req.id} className="record-row">
                  <div className="record-row__main">
                    <div className="row-title">
                      <strong>{req.organizationName}</strong>
                      <Badge appearance="tint" color={req.status === 'approved' ? 'success' : req.status === 'rejected' ? 'danger' : 'warning'}>
                        {req.status}
                      </Badge>
                    </div>
                    <Body1>{req.purpose}</Body1>
                    <Caption1>
                      Requested data: {req.dataCategories.map((c) => DATA_CATEGORY_LABELS[c]).join(' · ')}
                    </Caption1>
                    <Caption1>
                      Requested duration: {req.requestedDurationDays} days · Requested {req.requestedAt}
                      {req.decidedBy ? ` · Decided by ${req.decidedBy} (${req.decidedAt})` : ''}
                    </Caption1>
                  </div>
                  {req.status === 'pending' && canApproveConsent ? (
                    <div className="row-actions">
                      <Button
                        size="small"
                        appearance="primary"
                        icon={<CheckmarkRegular />}
                        onClick={() => { setApproveTarget(req); setDurationDays(String(req.requestedDurationDays)); }}
                      >
                        Approve
                      </Button>
                      <Button size="small" appearance="subtle" icon={<DismissRegular />} onClick={() => rejectRequest(req)}>
                        Reject
                      </Button>
                    </div>
                  ) : null}
                </Card>
              ))}
            </div>
          ) : null}

          {activeTab === 'disclosures' ? (
            <>
              <CardHeader header={<SectionHeading title="Disclosure & Consent Register" icon={<ShieldCheckmarkRegular />} />} description="Review active permissions, data categories, expiration dates, and revoke access." />
              <DataRegion state={previewState} title="Disclosure register" onRetry={() => undefined} emptyAction={canApproveConsent ? <Button appearance="primary" onClick={() => setCreateOpen(true)}>{t(language, 'newDisclosure')}</Button> : undefined}>
                <div className="table-scroll">
                  <Table aria-label="Traceability disclosure register">
                    <TableHeader>
                      <TableRow>
                        <TableHeaderCell>Data Scope</TableHeaderCell>
                        <TableHeaderCell>Organization</TableHeaderCell>
                        <TableHeaderCell>Purpose</TableHeaderCell>
                        <TableHeaderCell>Duration / Status</TableHeaderCell>
                        <TableHeaderCell>Action</TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {state.disclosures.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell><strong>{item.record}</strong><br /><Caption1>Added {item.createdAt}</Caption1></TableCell>
                          <TableCell>{item.partner}</TableCell>
                          <TableCell>{item.purpose}</TableCell>
                          <TableCell>
                            <Badge appearance="tint" color={item.status === 'Revoked' ? 'subtle' : item.status === 'Purpose limited' ? 'warning' : 'success'}>
                              {item.status}
                            </Badge>
                            {item.expiresAt ? <><br /><Caption1>Expires {item.expiresAt} ({item.durationDays}d)</Caption1></> : null}
                          </TableCell>
                          <TableCell>
                            {item.status !== 'Revoked' && item.status !== 'Evidence only' && canRevokeConsent
                              ? <Button appearance="subtle" onClick={() => setRevokeTarget(item)}>Revoke access</Button>
                              : <Caption1>{item.status === 'Revoked' ? 'No access' : 'Evidence only'}</Caption1>}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </DataRegion>
            </>
          ) : null}

          {activeTab === 'audit' ? (
            <>
              <CardHeader header={<SectionHeading title="Consent & Access History" icon={<HistoryRegular />} />} description="Auditable log of consent grants, rejections, and revocations." />
              <DataRegion state={previewState} title="Consent audit history" onRetry={() => undefined}>
                <div className="audit-timeline">
                  {state.audit.map((item) => (
                    <div className="audit-row" key={item.id}>
                      <span className="audit-marker"><ShieldCheckmarkRegular /></span>
                      <div><strong>{item.action}</strong><Caption1>{item.detail}</Caption1></div>
                      <Caption1>{item.occurredAt}</Caption1>
                    </div>
                  ))}
                </div>
              </DataRegion>
            </>
          ) : null}
        </Card>
      </div>

      <AppDialog open={createOpen} title="Create a purpose-limited data disclosure" description="Grant scoped access to an organization with an explicit expiration window." onClose={() => { setCreateOpen(false); setError(''); }} actions={null}>
        <form className="dialog-form" onSubmit={createDisclosure}>
          <Field label="Organization" required>
            <Dropdown value={partner} selectedOptions={partner ? [partner] : []} onOptionSelect={(_, data) => setPartner(data.optionValue ?? '')}>
              {connect.organizations.map((org) => <Option key={org.id} value={org.name} text={org.name}>{org.name}</Option>)}
            </Dropdown>
          </Field>
          <Field label="Record label" required>
            <Dropdown value={record} selectedOptions={record ? [record] : []} onOptionSelect={(_, data) => setRecord(data.optionValue ?? '')}>
              {liveRecordOptions.map((item) => <Option key={item} value={item} text={item}>{item}</Option>)}
            </Dropdown>
          </Field>
          <Field label="Data categories">
            <div className="record-list">
              {(Object.keys(DATA_CATEGORY_LABELS) as DataCategory[]).map((cat) => (
                <Checkbox
                  key={cat}
                  checked={selectedCategories.includes(cat)}
                  onChange={(_, d) => toggleCategory(cat, d.checked === true)}
                  label={DATA_CATEGORY_LABELS[cat]}
                />
              ))}
            </div>
          </Field>
          <Field label="Specific purpose" required>
            <Input value={purpose} onChange={(_, d) => setPurpose(d.value)} placeholder="e.g. Veterinary consultation or buyer batch check" />
          </Field>
          <Field label="Access duration (days)" required>
            <Input type="number" min={1} max={365} value={disclosureDays} onChange={(_, d) => setDisclosureDays(d.value)} />
          </Field>
          <div className="hero-actions">
            <Button size="small" type="button" appearance="secondary" onClick={() => setDisclosureDays('2')}>48 hours (2d)</Button>
            <Button size="small" type="button" appearance="secondary" onClick={() => setDisclosureDays('7')}>7 days</Button>
            <Button size="small" type="button" appearance="secondary" onClick={() => setDisclosureDays('30')}>30 days</Button>
          </div>
          <Checkbox checked={consentChecked} onChange={(_, data) => setConsentChecked(data.checked === true)} label="I authorize this time-limited, purpose-bound disclosure. I can revoke it anytime." />
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions"><Button appearance="secondary" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button><Button appearance="primary" type="submit">Save disclosure consent</Button></div>
        </form>
      </AppDialog>

      <AppDialog
        open={approveTarget !== null}
        title={`Approve Access Request · ${approveTarget?.organizationName ?? ''}`}
        description="Set the exact access duration in days. Only the listed data categories will be authorized."
        onClose={() => setApproveTarget(null)}
        onConfirm={approveRequest}
        confirmLabel="Approve Scoped Consent"
      >
        {approveTarget ? (
          <div className="dialog-form">
            <Body1><strong>Purpose:</strong> {approveTarget.purpose}</Body1>
            <Caption1>Categories: {approveTarget.dataCategories.map((c) => DATA_CATEGORY_LABELS[c]).join(', ')}</Caption1>
            <Field label="Approved duration (days)">
              <Input type="number" min={1} max={365} value={durationDays} onChange={(_, d) => setDurationDays(d.value)} />
            </Field>
          </div>
        ) : null}
      </AppDialog>

      <AppDialog
        open={revokeTarget !== null}
        title="Revoke partner access"
        description={revokeTarget ? `Revoke ${revokeTarget.partner} access to ${revokeTarget.record}? The change is recorded in audit history.` : undefined}
        onClose={() => setRevokeTarget(null)}
        onConfirm={revokeDisclosure}
        confirmLabel="Revoke this disclosure"
      >
        <Body1>This immediately terminates the permission and records the revocation event.</Body1>
      </AppDialog>
    </div>
  );
}
