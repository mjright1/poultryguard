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
  ArrowSyncRegular,
  CheckmarkRegular,
  ClockRegular,
  HistoryRegular,
  WarningRegular,
  WifiOffRegular,
} from '@fluentui/react-icons';
import { useState, type FormEvent, type ReactNode } from 'react';
import type { SyncItem } from '../api/types';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { pushQueueToBackend } from '../offline/syncEngine';
import { useFarm } from '../state/FarmProvider';
import { makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, SectionHeading, FormError } from '../components/PagePrimitives';

type SyncTab = 'queue' | 'activity';

export function SyncPage() {
  const { state, dispatch } = useFarm();
  const language = state.settings.language;
  const previewState = usePreviewState();
  const [activeTab, setActiveTab] = useState<SyncTab>('queue');
  const [activity, setActivity] = useState('');
  const [detail, setDetail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState<SyncItem | null>(null);

  const queued = state.syncQueue.filter((item) => item.status === 'Queued');
  const synced = state.syncQueue.filter((item) => item.status === 'Synced');
  const conflicted = queued.filter((item) => item.conflict);

  const enqueueActivity = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!activity.trim() || !detail.trim()) {
      setError('Enter an activity name and a short description before saving.');
      return;
    }
    if (!state.settings.offlineMode) {
      setError('Turn on offline mode before adding a queued activity.');
      return;
    }
    const item: SyncItem = {
      id: makeRecordId('sync'),
      record: activity.trim(),
      detail: detail.trim(),
      queuedAt: new Intl.DateTimeFormat('en-UG', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()),
      status: 'Queued',
      conflict: null,
      resolution: null,
    };
    dispatch({ type: 'enqueue', item });
    setActivity('');
    setDetail('');
    setError('');
    setMessage(`${item.record} saved locally and queued for synchronization.`);
  };

  const syncNow = async () => {
    if (state.settings.offlineMode) {
      setMessage('You are offline. Queued records remain saved on this device (IndexedDB + localStorage) until offline mode is turned off.');
      return;
    }
    const ready = queued.filter((item) => !item.conflict);
    if (ready.length === 0) {
      setMessage(conflicted.length > 0 ? 'Resolve the duplicate-lot conflict before syncing.' : 'No queued records are ready to sync.');
      return;
    }
    const outcome = await pushQueueToBackend(ready);
    if (!outcome.confirmedByServer) {
      setMessage(outcome.message);
      return;
    }
    dispatch({
      type: 'sync-queue',
      audit: makeAudit('Server synchronization confirmed', `${outcome.appliedIds.length} applied, ${outcome.duplicateIds.length} deduplicated`),
    });
    setMessage(outcome.message);
  };

  const resolveConflict = (choice: 'keep-local' | 'keep-existing' | 'merge') => {
    if (!conflict) return;
    const actionLabel = choice === 'keep-local' ? 'Kept this device entry' : choice === 'keep-existing' ? 'Kept existing lot' : 'Merged lot details';
    dispatch({
      type: 'resolve-conflict',
      itemId: conflict.id,
      choice,
      audit: makeAudit('Duplicate lot conflict resolved', `${conflict.record} · ${actionLabel}`),
    });
    setMessage(`${conflict.record}: ${actionLabel.toLowerCase()}.`);
    setConflict(null);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="FARM WORKSPACE / DATA MANAGEMENT"
        title={t(language, 'sync')}
        description={t(language, 'syncDescription')}
        action={<Badge appearance="tint" color={state.settings.offlineMode ? 'warning' : 'success'} icon={state.settings.offlineMode ? <WifiOffRegular /> : <ArrowSyncRegular />}>{state.settings.offlineMode ? 'Offline mode' : 'Online · local preview'}</Badge>}
      />
      <HeroPanel
        eyebrow="DEVICE SYNC STATUS"
        title={state.settings.offlineMode ? 'You’re working offline.' : 'Your local queue is ready.'}
        description={state.settings.offlineMode ? 'New updates stay on this device until offline mode is turned off.' : 'Review pending records and sync only after resolving conflicts.'}
        heroImage="images/server-shield.jpg"
        statusLabel={state.settings.offlineMode ? 'Offline Active' : 'IndexedDB Ready'}
        statusDetail={`${queued.length} queued · ${synced.length} synced`}
        primaryAction={<Button appearance="primary" icon={<ArrowSyncRegular />} disabled={state.settings.offlineMode} onClick={() => void syncNow()}>{t(language, 'syncNow')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<WarningRegular />} disabled={!conflicted.length} onClick={() => setConflict(conflicted[0] ?? null)}>{t(language, 'resolveConflict')}</Button>}
      />
      <div className="offline-toggle-card">
        <div className="offline-toggle-card__text"><span className="metric-icon"><WifiOffRegular /></span><div><Title3>Offline mode</Title3><Body1>Queue field activity without a connection. Records stay in this browser.</Body1></div></div>
        <Checkbox checked={state.settings.offlineMode} onChange={(_, data) => {
          dispatch({ type: 'set-offline', offline: data.checked === true });
          setMessage(data.checked === true ? 'Offline mode enabled. New activity will be queued locally.' : 'Offline mode disabled. Review and sync the queue when ready.');
        }} label={state.settings.offlineMode ? 'Enabled' : 'Disabled'} />
      </div>
      <section className="metric-grid metric-grid--compact" aria-label="Synchronization summary">
        <SummaryCard value={String(queued.length)} label="Waiting to sync" icon={<ClockRegular />} />
        <SummaryCard value={String(synced.length)} label="Synced today" icon={<CheckmarkRegular />} />
        <SummaryCard value={String(conflicted.length)} label="Needs your attention" icon={<WarningRegular />} warning />
        <SummaryCard value={state.syncQueue[0]?.queuedAt ?? '—'} label="Latest queue update" icon={<ArrowSyncRegular />} />
      </section>
      {message ? <div className="inline-success" role="status">{message}</div> : null}
      <div className="sync-columns">
        <Card className="content-card">
          <div className="panel-color-bar panel-color-bar--green">
            <span>Field Activity Entry</span>
            <Badge appearance="filled" color="success">Offline-safe</Badge>
          </div>
          <CardHeader header={<SectionHeading title="Add field activity" icon={<WifiOffRegular />} />} description={state.settings.offlineMode ? 'Save an activity to the local sync queue.' : 'Turn on offline mode to queue new field activity.'} />
          <form className="page-form" onSubmit={enqueueActivity}>
            <Field label="Activity name" required><Input value={activity} onChange={(_, data) => setActivity(data.value)} placeholder="e.g. Water line inspection" /></Field>
            <Field label="Activity details" required validationState={state.settings.offlineMode ? 'none' : 'warning'} validationMessage="Activity will be stored locally until you reconnect.">
              <Textarea value={detail} onChange={(_, data) => setDetail(data.value)} placeholder="Add flock, house, or record details" />
            </Field>
            {error ? <FormError>{error}</FormError> : null}
            <Button appearance="primary" type="submit" icon={<ArrowSyncRegular />} disabled={!state.settings.offlineMode}>Save activity to offline queue</Button>
          </form>
        </Card>
        <Card className="content-card">
          <div className="panel-color-bar panel-color-bar--slate">
            <span>Offline Sync Queue &amp; Conflict Log</span>
            <Badge appearance="filled" color="informative">{queued.length} waiting</Badge>
          </div>
          <CardHeader header={<SectionHeading title="Sync queue" icon={<ArrowSyncRegular />} />} description="Review updates saved on this device." />
          <TabList selectedValue={activeTab} onTabSelect={(_, data) => {
            if (data.value === 'queue' || data.value === 'activity') setActiveTab(data.value);
          }} className="page-tabs">
            <Tab value="queue">Queue <Badge appearance="tint">{queued.length}</Badge></Tab>
            <Tab value="activity" icon={<HistoryRegular />}>{t(language, 'recentActivity')}</Tab>
          </TabList>
          <DataRegion state={previewState} title="Sync queue" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => dispatch({ type: 'set-offline', offline: true })}>Enable offline mode</Button>}>
            {activeTab === 'queue' ? (
              <div className="table-scroll">
                <Table aria-label="Synchronization queue">
                  <TableHeader><TableRow><TableHeaderCell>Record</TableHeaderCell><TableHeaderCell>Queue time</TableHeaderCell><TableHeaderCell>Status</TableHeaderCell><TableHeaderCell>Conflict</TableHeaderCell><TableHeaderCell>Action</TableHeaderCell></TableRow></TableHeader>
                  <TableBody>
                    {state.syncQueue.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell><strong>{item.record}</strong><br /><Caption1>{item.detail}</Caption1></TableCell>
                        <TableCell>{item.queuedAt}</TableCell>
                        <TableCell><QueueBadge item={item} /></TableCell>
                        <TableCell>{item.conflict ? <Badge appearance="tint" color="warning">{item.conflict}</Badge> : item.resolution ? <Caption1>Resolved · {item.resolution}</Caption1> : <Caption1>None</Caption1>}</TableCell>
                        <TableCell>{item.conflict ? <Button appearance="secondary" onClick={() => setConflict(item)}>Resolve</Button> : <Caption1>{item.status === 'Queued' ? 'Ready' : item.status}</Caption1>}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="record-list">
                {state.audit.slice(0, 10).map((item) => <div className="audit-row" key={item.id}><span className="audit-marker"><HistoryRegular /></span><div><strong>{item.action}</strong><Caption1>{item.detail}</Caption1></div><Caption1>{item.occurredAt}</Caption1></div>)}
              </div>
            )}
          </DataRegion>
        </Card>
      </div>
      <div className="page-action-bar">
        <Caption1>{queued.length} records queued · locally saved · no network synchronization is performed.</Caption1>
        <Button appearance="secondary" onClick={() => setActiveTab('queue')}>Review queue</Button>
        <Button appearance="primary" icon={<ArrowSyncRegular />} onClick={() => void syncNow()} disabled={state.settings.offlineMode}>{t(language, 'syncNow')}</Button>
      </div>
      <AppDialog open={conflict !== null} title="Resolve duplicate-lot conflict" description={conflict ? `${conflict.record} is flagged because a duplicate lot may already exist. Review the local entry before sync.` : undefined} onClose={() => setConflict(null)} actions={null}>
        {conflict ? (
          <div className="dialog-form">
            <div className="conflict-summary"><WarningRegular /><div><strong>{conflict.conflict}</strong><Caption1>{conflict.detail}</Caption1></div></div>
            <div className="conflict-choice-list">
              <Button appearance="primary" onClick={() => resolveConflict('keep-local')}>Keep this device’s entry</Button>
              <Button appearance="secondary" onClick={() => resolveConflict('keep-existing')}>Keep existing lot and dismiss local entry</Button>
              <Button appearance="secondary" onClick={() => resolveConflict('merge')}>Merge details, then sync</Button>
            </div>
            <Caption1>Choosing an option updates the queue and appends a local audit event. No external records are changed.</Caption1>
          </div>
        ) : null}
      </AppDialog>
    </div>
  );
}

function SummaryCard({ value, label, icon, warning = false }: { value: string; label: string; icon: ReactNode; warning?: boolean }) {
  return <Card className={warning ? 'metric-card metric-card--accent' : 'metric-card'}><div className="metric-summary"><span className="metric-icon">{icon}</span><div><div className="metric-value">{value}</div><Caption1 className="metric-note">{label}</Caption1></div></div></Card>;
}

function QueueBadge({ item }: { item: SyncItem }) {
  if (item.status === 'Synced') return <Badge appearance="tint" color="success">Synced</Badge>;
  if (item.status === 'Dismissed') return <Badge appearance="tint" color="subtle">Dismissed</Badge>;
  return <Badge appearance="tint" color={item.conflict ? 'warning' : 'informative'}>{item.conflict ? 'Queued · review' : 'Queued'}</Badge>;
}
