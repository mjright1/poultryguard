import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Checkbox,
  Field,
  Tab,
  TabList,
  Textarea,
  Title3,
} from '@fluentui/react-components';
import {
  ArrowRightRegular,
  BuildingRegular,
  ContactCardRegular,
  DocumentRegular,
  FoodRegular,
  PeopleRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, FormError, SectionHeading } from '../components/PagePrimitives';
import type { Partner, PartnerRequest, SyncItem } from '../api/types';

type PartnerFilter = 'all' | 'buyer' | 'services' | 'finance';

function iconForPartner(category: string): ReactNode {
  if (category === 'Supplier') return <FoodRegular />;
  if (category === 'Vet' || category === 'Insurer') return <ShieldCheckmarkRegular />;
  if (category === 'Buyer') return <BuildingRegular />;
  if (category === 'Government') return <DocumentRegular />;
  return <ContactCardRegular />;
}

function matchesFilter(partner: Partner, filter: PartnerFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'buyer') return partner.category === 'Buyer';
  if (filter === 'finance') return partner.category === 'SACCO' || partner.category === 'Insurer';
  return partner.category === 'Vet' || partner.category === 'Supplier' || partner.category === 'Government';
}

export function PartnersPage() {
  const { state, dispatch } = useFarm();
  const language = state.settings.language;
  const navigate = useNavigate();
  const previewState = usePreviewState();
  const [filter, setFilter] = useState<PartnerFilter>('all');
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null);
  const [requestText, setRequestText] = useState('');
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const visiblePartners = useMemo(() => state.partners.filter((item) => matchesFilter(item, filter)), [state.partners, filter]);

  const submitRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedPartner || !consent || !requestText.trim()) {
      setError('Add a request purpose and explicitly authorize this simulated request.');
      return;
    }
    const requestId = makeRecordId('request');
    const request: PartnerRequest = {
      id: requestId,
      partner: selectedPartner.name,
      request: requestText.trim(),
      requestedAt: 'Today · just now',
      status: 'Simulated request created',
    };
    const queueItem: SyncItem | null = state.settings.offlineMode ? {
      id: makeRecordId('sync'),
      record: `Partner request · ${selectedPartner.name}`,
      detail: requestText.trim(),
      queuedAt: new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()),
      status: 'Queued',
      conflict: null,
      resolution: null,
    } : null;
    dispatch({ type: 'partner-request', request, queueItem });
    setConfirmation(`Local request saved for ${selectedPartner.name}. No partner was contacted and no records were shared.`);
    setSelectedPartner(null);
    setRequestText('');
    setConsent(false);
    setError('');
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="PARTNER CONNECTIONS"
        title={t(language, 'partners')}
        description={t(language, 'partnersDescription')}
        action={<Button appearance="secondary" icon={<ShieldCheckmarkRegular />} onClick={() => navigate('/traceability')}>{t(language, 'manageAccess')}</Button>}
      />
      <HeroPanel
        eyebrow="YOU’RE IN CONTROL"
        title="Good partnerships start with your permission."
        description="Review each organization and prepare a purpose-limited connection request. No external party is contacted or granted data access."
        primaryAction={<Button appearance="primary" icon={<PeopleRegular />} onClick={() => navigate('/traceability')}>{t(language, 'manageAccess')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<ArrowRightRegular />} onClick={() => setFilter('all')}>Browse all partners</Button>}
      />
      <Card className="notice-card notice-card--warning">
        <WarningRegular />
        <Body1>Credentials shown as evidence are not certification. Finance, insurance, veterinary, and eligibility decisions remain independent.</Body1>
      </Card>
      {confirmation ? <div className="inline-success" role="status">{confirmation}</div> : null}
      <Card className="content-card">
        <TabList selectedValue={filter} onTabSelect={(_, data) => {
          if (data.value === 'all' || data.value === 'buyer' || data.value === 'services' || data.value === 'finance') setFilter(data.value);
        }} className="page-tabs" aria-label="Partner directory filters">
          <Tab value="all">All partners <Badge appearance="tint">{state.partners.length}</Badge></Tab>
          <Tab value="buyer">Buyers</Tab>
          <Tab value="services">Services</Tab>
          <Tab value="finance">Finance &amp; cover</Tab>
        </TabList>
        <CardHeader header={<SectionHeading title={t(language, 'partnerDirectory')} icon={<BuildingRegular />} />} description="Browse local organizations and the workflows they describe." />
        <DataRegion state={previewState} title="Partner directory" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => setFilter('all')}>Show all partners</Button>} emptyMessage="No partners in this view">
          <div className="partner-grid">
            {visiblePartners.map((partner) => (
              <Card className="partner-card" key={partner.id}>
                <div className="partner-card__head">
                  <span className="partner-icon">{iconForPartner(partner.category)}</span>
                  <Badge appearance="tint" color={partner.category === 'SACCO' || partner.category === 'Government' ? 'warning' : 'success'}>{partner.category}</Badge>
                </div>
                <Title3>{partner.name}</Title3>
                <Body1>{partner.focus}</Body1>
                <Caption1>{partner.note}</Caption1>
                <div className="partner-card__focus"><span>Workflow focus</span><strong>{partner.focus}</strong></div>
                {partner.category === 'SACCO' || partner.category === 'Insurer'
                  ? <Badge appearance="tint" color="warning">Independent decision</Badge>
                  : partner.category === 'Government' ? <Badge appearance="tint" color="warning">Consent required</Badge> : <Badge appearance="tint" color="success">Available to review</Badge>}
                <div className="partner-card__actions">
                  <Button appearance="primary" onClick={() => { setSelectedPartner(partner); setRequestText(partner.focus); setError(''); setConsent(false); }}>Review workflow</Button>
                  <Button appearance="subtle" onClick={() => navigate('/traceability')}>Data access</Button>
                </div>
              </Card>
            ))}
          </div>
        </DataRegion>
      </Card>

      <div className="content-grid content-grid--overview">
        <Card className="notice-card notice-card--info">
          <ShieldCheckmarkRegular />
          <div><Title3>Your data, your decision</Title3><Body1>Purpose-limited access can be reviewed and revoked in Traceability.</Body1></div>
          <Button appearance="secondary" onClick={() => navigate('/traceability')}>Review permissions</Button>
        </Card>
        <Card className="content-card">
          <CardHeader header={<SectionHeading title="Recent partner activity" icon={<ContactCardRegular />} />} description="Purpose-limited connection requests prepared in this workspace." />
          {state.partnerRequests.length === 0
            ? <Body1>No new partner requests. You will review each request before anything is shared.</Body1>
            : <div className="record-list">{state.partnerRequests.slice(0, 4).map((request) => <PartnerRequestRow key={request.id} request={request} />)}</div>}
        </Card>
      </div>

      <AppDialog open={selectedPartner !== null} title={`Review ${selectedPartner?.name ?? 'partner'} workflow`} description="This prepares a local connection request. It does not contact the organization or share farm records." onClose={() => { setSelectedPartner(null); setError(''); }} actions={null}>
        {selectedPartner ? (
          <form className="dialog-form" onSubmit={submitRequest}>
            <div className="partner-dialog-summary"><span className="partner-icon">{iconForPartner(selectedPartner.category)}</span><div><strong>{selectedPartner.focus}</strong><Caption1>{selectedPartner.note}</Caption1></div></div>
            {selectedPartner.category === 'SACCO' ? <Badge appearance="tint" color="warning">Credit decisions remain independent.</Badge> : null}
            {selectedPartner.category === 'Insurer' ? <Badge appearance="tint" color="warning">Coverage and eligibility decisions remain independent.</Badge> : null}
            <Field label="Request purpose" required validationState={requestText.trim() ? 'none' : 'warning'} validationMessage="Keep requests limited to the partner's stated focus.">
              <Textarea value={requestText} onChange={(_, data) => setRequestText(data.value)} placeholder="Describe what you want to ask" />
            </Field>
            <Checkbox checked={consent} onChange={(_, data) => setConsent(data.checked === true)} label={selectedPartner.category === 'Government' ? 'I explicitly consent to preparing a producer-record service request. No records are shared.' : 'I authorize preparing this local connection request. No farm records are shared.'} />
            {error ? <FormError>{error}</FormError> : null}
            <div className="dialog-actions"><Button appearance="secondary" type="button" onClick={() => setSelectedPartner(null)}>Cancel</Button><Button appearance="primary" type="submit">Save connection request</Button></div>
          </form>
        ) : null}
      </AppDialog>
    </div>
  );
}

function PartnerRequestRow({ request }: { request: PartnerRequest }) {
  return (
    <div className="record-row record-row--compact">
      <div className="record-row__icon"><ContactCardRegular /></div>
      <div className="record-row__main"><strong>{request.partner}</strong><Caption1>{request.request}</Caption1><Caption1>{request.requestedAt} · {request.status}</Caption1></div>
      <Badge appearance="tint" color="informative">Local only</Badge>
    </div>
  );
}
