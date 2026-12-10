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
  HistoryRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Disclosure } from '../api/types';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, SectionHeading, FormError } from '../components/PagePrimitives';

type TrustTab = 'disclosures' | 'audit';

export function TraceabilityPage() {
  const { state, dispatch } = useFarm();
  const language = state.settings.language;
  const navigate = useNavigate();
  const previewState = usePreviewState();
  const [activeTab, setActiveTab] = useState<TrustTab>('disclosures');
  const [createOpen, setCreateOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<Disclosure | null>(null);
  const [partner, setPartner] = useState('');
  const [record, setRecord] = useState('');
  const [purpose, setPurpose] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [error, setError] = useState('');

  const activeCount = state.disclosures.filter((item) => item.status !== 'Revoked').length;
  const createDisclosure = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!partner || !record || !purpose.trim() || !consentChecked) {
      setError('Choose a partner, record, specific purpose, and confirm your consent.');
      return;
    }
    const disclosure: Disclosure = {
      id: makeRecordId('disclosure'),
      record,
      partner,
      purpose: purpose.trim(),
      status: partner === 'Kasaana Poultry Co-op' ? 'Evidence only' : 'Active until revoked',
      createdAt: 'Today · just now',
    };
    dispatch({
      type: 'grant-disclosure',
      disclosure,
      audit: makeAudit('Consent granted', `${partner} · ${record} · ${purpose.trim()}`),
    });
    setCreateOpen(false);
    setPartner('');
    setRecord('');
    setPurpose('');
    setConsentChecked(false);
    setError('');
  };

  const revokeDisclosure = () => {
    if (!revokeTarget) return;
    dispatch({
      type: 'revoke-disclosure',
      disclosureId: revokeTarget.id,
      audit: makeAudit('Consent revoked', `${revokeTarget.partner} · ${revokeTarget.record}`),
    });
    setRevokeTarget(null);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="TRUST & TRANSPARENCY / FARM RECORD SHARING"
        title={t(language, 'traceability')}
        description={t(language, 'traceabilityDescription')}
        action={(
          <div className="page-title__actions">
            <Button appearance="secondary" icon={<ArrowRightRegular />} onClick={() => navigate('/partners')}>{t(language, 'managePartners')}</Button>
            <Button appearance="primary" icon={<AddRegular />} onClick={() => setCreateOpen(true)}>{t(language, 'newDisclosure')}</Button>
          </div>
        )}
      />
      <HeroPanel
        eyebrow="FARMER-CONTROLLED SHARING"
        title="Every share has a purpose."
        description="Partners receive only the records you authorize. Review purpose, evidence scope, and access status whenever needed."
        primaryAction={<Button appearance="primary" icon={<AddRegular />} onClick={() => setCreateOpen(true)}>{t(language, 'newDisclosure')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<HistoryRegular />} onClick={() => setActiveTab('audit')}>{t(language, 'auditHistory')}</Button>}
      />
      <div className="content-grid content-grid--trust">
        <Card className="trust-summary content-card">
          <CardHeader header={<SectionHeading title="Sharing at a glance" icon={<ShieldCheckmarkRegular />} />} description="Your active permissions" />
          <div className="metric-value">{activeCount}</div>
          <Caption1>Partner disclosures</Caption1>
          <div className="safeguard-list">
            <div><ShieldCheckmarkRegular /><span>Purpose stated before sharing</span></div>
            <div><ShieldCheckmarkRegular /><span>Evidence shared, not ownership</span></div>
            <div><ShieldCheckmarkRegular /><span>Revocation recorded in audit history</span></div>
          </div>
          <div className="notice-card notice-card--info">
            <WarningRegular />
            <Body1>All partner records here are synthetic. Evidence is not certification or a guarantee.</Body1>
          </div>
        </Card>
        <Card className="content-card">
          <TabList selectedValue={activeTab} onTabSelect={(_, data) => {
            if (data.value === 'disclosures' || data.value === 'audit') setActiveTab(data.value);
          }} className="page-tabs">
            <Tab value="disclosures" icon={<ShieldCheckmarkRegular />}>All disclosures <Badge appearance="tint">{state.disclosures.length}</Badge></Tab>
            <Tab value="audit" icon={<HistoryRegular />}>{t(language, 'auditHistory')}</Tab>
          </TabList>
          {activeTab === 'disclosures' ? (
            <>
              <CardHeader header={<SectionHeading title="Disclosure register" icon={<ShieldCheckmarkRegular />} />} description="Review what is shared, with whom, and under which purpose." />
              <DataRegion state={previewState} title="Disclosure register" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => setCreateOpen(true)}>{t(language, 'newDisclosure')}</Button>}>
                <div className="table-scroll">
                  <Table aria-label="Traceability disclosure register">
                    <TableHeader><TableRow><TableHeaderCell>Disclosure</TableHeaderCell><TableHeaderCell>Shared with</TableHeaderCell><TableHeaderCell>Purpose</TableHeaderCell><TableHeaderCell>Access</TableHeaderCell><TableHeaderCell>Action</TableHeaderCell></TableRow></TableHeader>
                    <TableBody>
                      {state.disclosures.map((item) => (
                        <TableRow key={item.id}>
                          <TableCell><strong>{item.record}</strong><br /><Caption1>Farm record · added {item.createdAt}</Caption1></TableCell>
                          <TableCell>{item.partner}</TableCell><TableCell>{item.purpose}</TableCell>
                          <TableCell><Badge appearance="tint" color={item.status === 'Revoked' ? 'subtle' : item.status === 'Purpose limited' ? 'warning' : 'success'}>{item.status}</Badge></TableCell>
                          <TableCell>{item.status !== 'Revoked' && item.status !== 'Evidence only'
                            ? <Button appearance="subtle" onClick={() => setRevokeTarget(item)}>Revoke access</Button>
                            : <Caption1>{item.status === 'Revoked' ? 'No access' : 'Evidence only'}</Caption1>}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </DataRegion>
            </>
          ) : (
            <>
              <CardHeader header={<SectionHeading title="Consent audit timeline" icon={<HistoryRegular />} />} description="Local record of permission changes." />
              <DataRegion state={previewState} title="Consent audit history" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => setCreateOpen(true)}>{t(language, 'newDisclosure')}</Button>}>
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
          )}
        </Card>
      </div>

      <AppDialog open={createOpen} title="Create a traceability disclosure" description="Select the smallest record set needed. Nothing is shared outside this local demo." onClose={() => { setCreateOpen(false); setError(''); }} actions={null}>
        <form className="dialog-form" onSubmit={createDisclosure}>
          <Field label="Partner" required>
            <Dropdown value={partner} selectedOptions={partner ? [partner] : []} onOptionSelect={(_, data) => setPartner(data.optionValue ?? '')}>
              {['Nile Fresh Buyers', 'Kampala Vet Services', 'Kasaana Poultry Co-op', ...state.partners.map((item) => item.name).filter((name) => name !== 'Nile Fresh Buyers' && name !== 'Kampala Vet Services')].map((name) => <Option key={name} value={name} text={name}>{name}</Option>)}
            </Dropdown>
          </Field>
          <Field label="Record to disclose" required>
            <Dropdown value={record} selectedOptions={record ? [record] : []} onOptionSelect={(_, data) => setRecord(data.optionValue ?? '')}>
              {['FLOCK-A1 batch', 'House 1 environment log', 'EG-2026-1209-A', 'Producer profile (limited)'].map((item) => <Option key={item} value={item} text={item}>{item}</Option>)}
            </Dropdown>
          </Field>
          <Field label="Specific purpose" required validationState={purpose.trim().length > 0 ? 'none' : 'warning'} validationMessage="Keep the purpose narrow; access is purpose-limited.">
            <Dropdown value={purpose} selectedOptions={purpose ? [purpose] : []} onOptionSelect={(_, data) => setPurpose(data.optionValue ?? '')}>
              {['Buyer quality verification', 'Veterinary consultation', 'Coop certification evidence', 'Producer service request'].map((item) => <Option key={item} value={item} text={item}>{item}</Option>)}
            </Dropdown>
          </Field>
          <Checkbox checked={consentChecked} onChange={(_, data) => setConsentChecked(data.checked === true)} label="I authorize this purpose-limited disclosure. I can revoke it later." />
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions"><Button appearance="secondary" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button><Button appearance="primary" type="submit">Save disclosure consent</Button></div>
        </form>
      </AppDialog>
      <AppDialog
        open={revokeTarget !== null}
        title="Revoke partner access"
        description={revokeTarget ? `Revoke ${revokeTarget.partner} access to ${revokeTarget.record}? The change will be added to your local audit timeline.` : undefined}
        onClose={() => setRevokeTarget(null)}
        onConfirm={revokeDisclosure}
        confirmLabel="Revoke this disclosure"
      >
        <Body1>This action stops the simulated permission in this browser workspace.</Body1>
      </AppDialog>
    </div>
  );
}
