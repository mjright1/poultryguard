import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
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
  ArrowDownloadRegular,
  CheckmarkRegular,
  ClipboardTaskRegular,
  FoodEggRegular,
  HistoryRegular,
  ShieldCheckmarkRegular,
} from '@fluentui/react-icons';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { EggBatch } from '../api/types';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, newEggBatchId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, SectionHeading, FormError } from '../components/PagePrimitives';

type EggTab = 'collection' | 'quality' | 'reconciliation';

export function EggsPage() {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const language = state.settings.language;
  const location = useLocation();
  const previewState = usePreviewState();
  const [activeTab, setActiveTab] = useState<EggTab>('collection');
  const [collectionDate, setCollectionDate] = useState('2026-12-09');
  const [flockId, setFlockId] = useState(farmCtx.farmFlocks[0]?.id ?? state.flocks[0]?.id ?? '');
  const [grade, setGrade] = useState<EggBatch['grade'] | ''>('Large');
  const [count, setCount] = useState('');
  const [quality, setQuality] = useState('92');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [confirmBatch, setConfirmBatch] = useState<EggBatch | null>(null);

  useEffect(() => {
    if (new URLSearchParams(location.search).get('action') === 'capture') setActiveTab('collection');
  }, [location.search]);

  const todaysTotal = state.eggs.filter((batch) => batch.collectedAt.startsWith('Today')).reduce((total, batch) => total + batch.count, 0);
  const reconciledCount = state.eggs.filter((batch) => batch.status === 'Reconciled').length;
  const avgQuality = state.eggs.length
    ? Math.round(state.eggs.reduce((total, batch) => total + batch.qualityPercent, 0) / state.eggs.length)
    : 0;

  const saveCollection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedCount = Number(count);
    const parsedQuality = Number(quality);
    if (!collectionDate || !flockId || !grade || !Number.isInteger(parsedCount) || parsedCount <= 0) {
      setError('Select a collection date, flock, grade, and a positive whole-number egg count.');
      setSuccess('');
      return;
    }
    if (!Number.isInteger(parsedQuality) || parsedQuality < 0 || parsedQuality > 100) {
      setError('Quality review must be a whole-number percentage from 0 to 100.');
      setSuccess('');
      return;
    }
    const todayLabel = collectionDate === '2026-12-09' ? `Today · ${currentTimeLabel()}` : collectionDate;
    const batch: EggBatch = {
      id: newEggBatchId(state.eggs.length),
      grade,
      count: parsedCount,
      qualityPercent: parsedQuality,
      status: 'Needs review',
      collectedAt: todayLabel,
    };
    dispatch({
      type: 'add-egg',
      batch,
      audit: makeAudit('Egg batch captured', `${batch.id} · ${batch.count} ${batch.grade} eggs · ${flockId}`),
    });
    setCount('');
    setSuccess(`${batch.id} saved locally and added to the reconciliation queue.`);
    setError('');
  };

  const reconcile = () => {
    if (!confirmBatch) return;
    dispatch({
      type: 'reconcile-egg',
      batchId: confirmBatch.id,
      audit: makeAudit('Egg batch reconciled', `${confirmBatch.id} · ${confirmBatch.count} eggs`),
    });
    setSuccess(`${confirmBatch.id} marked reconciled. The action is in local audit history.`);
    setConfirmBatch(null);
  };

  const openReconcile = (batch: EggBatch) => {
    setConfirmBatch(batch);
    setError('');
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="PRODUCTION / COLLECTION RECORDS"
        title={t(language, 'eggs')}
        description={t(language, 'eggsDescription')}
        action={(
          <div className="page-title__actions">
            <Button appearance="secondary" icon={<ArrowDownloadRegular />} onClick={() => window.print()}>Export ledger</Button>
            <Button appearance="primary" icon={<AddRegular />} onClick={() => document.getElementById('collection-count')?.focus()}>{t(language, 'recordCollection')}</Button>
          </div>
        )}
      />
      <HeroPanel
        eyebrow="PRODUCTION · COLLECTION RECORDS"
        title="Capture each collection, reconcile with care."
        description="Record physical counts, verify quality, and keep a local audit history for every batch."
        statusLabel={`${todaysTotal.toLocaleString()} Eggs Today`}
        statusDetail={`${avgQuality}% average quality`}
        primaryAction={<Button appearance="primary" icon={<FoodEggRegular />} onClick={() => document.getElementById('collection-count')?.focus()}>{t(language, 'recordCollection')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<HistoryRegular />} onClick={() => setActiveTab('reconciliation')}>Review reconciliation</Button>}
      />
      <div className="metric-grid metric-grid--compact">
        <SummaryCard label="Eggs collected today" value={todaysTotal.toLocaleString()} icon={<FoodEggRegular />} />
        <SummaryCard label="Average quality review" value={`${avgQuality}%`} icon={<ShieldCheckmarkRegular />} />
        <SummaryCard label="Reconciled batches" value={`${reconciledCount} of ${state.eggs.length}`} icon={<CheckmarkRegular />} />
      </div>

      <Card className="content-card">
        <div className="panel-color-bar panel-color-bar--orange">
          <span>Egg Collection &amp; Reconciliation Ledger</span>
          <Badge appearance="filled" color="success">{reconciledCount}/{state.eggs.length} reconciled</Badge>
        </div>
        <TabList selectedValue={activeTab} onTabSelect={(_, data) => {
          if (data.value === 'collection' || data.value === 'quality' || data.value === 'reconciliation') setActiveTab(data.value);
        }} className="page-tabs">
          <Tab value="collection" icon={<FoodEggRegular />}>Collection log</Tab>
          <Tab value="quality" icon={<ShieldCheckmarkRegular />}>Quality checks</Tab>
          <Tab value="reconciliation" icon={<HistoryRegular />}>Reconciliation & audit</Tab>
        </TabList>

        <div className="two-column-form-layout">
          <Card className="form-panel">
            <CardHeader
              header={<SectionHeading title={t(language, 'captureCollection')} icon={<FoodEggRegular />} />}
              description="Log a batch from today's rounds. Counts are entered and verified by staff."
            />
            <form className="page-form" onSubmit={saveCollection}>
              <Field label="Collection date" required>
                <Input type="date" value={collectionDate} onChange={(_, data) => setCollectionDate(data.value)} />
              </Field>
              <Field label="Flock" required>
                <Dropdown
                  value={(() => {
                    const chosen = state.flocks.find((f) => f.id === flockId);
                    return chosen ? `${chosen.id} · ${chosen.breed} (${chosen.house})` : flockId;
                  })()}
                  selectedOptions={flockId ? [flockId] : []}
                  onOptionSelect={(_, data) => setFlockId(data.optionValue ?? '')}
                >
                  {farmCtx.farmFlocks.map((flock) => <Option key={flock.id} value={flock.id} text={`${flock.id} · ${flock.breed} (${flock.house})`}>{flock.id} · {flock.breed} ({flock.house})</Option>)}
                </Dropdown>
              </Field>
              <Field label="Egg grade" required>
                <Dropdown value={grade} selectedOptions={grade ? [grade] : []} onOptionSelect={(_, data) => {
                  if (data.optionValue === 'Large' || data.optionValue === 'Medium' || data.optionValue === 'Mixed') setGrade(data.optionValue);
                }}>
                  <Option value="Large" text="Large">Large</Option><Option value="Medium" text="Medium">Medium</Option><Option value="Mixed" text="Mixed">Mixed</Option>
                </Dropdown>
              </Field>
              <Field label="Egg count" required validationState="warning" validationMessage="Enter the physical count after collection; estimates are not saved as confirmed counts.">
                <Input id="collection-count" type="number" min="1" step="1" value={count} onChange={(_, data) => setCount(data.value)} placeholder="Enter quantity" />
              </Field>
              <Field label="Quality review (%)" required>
                <Input type="number" min="0" max="100" step="1" value={quality} onChange={(_, data) => setQuality(data.value)} />
              </Field>
              {error ? <FormError>{error}</FormError> : null}
              {success ? <div className="inline-success" role="status">{success}</div> : null}
              <Button type="submit" appearance="primary" icon={<CheckmarkRegular />}>{t(language, 'saveCollection')}</Button>
            </form>
          </Card>

          <Card className="ledger-panel">
            {activeTab === 'collection' ? (
              <>
                <CardHeader header={<SectionHeading title="Recent batches" icon={<ClipboardTaskRegular />} />} description="Collection records across the farm." />
                <DataRegion state={previewState} title="Recent batches" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => document.getElementById('collection-count')?.focus()}>{t(language, 'recordCollection')}</Button>}>
                  <BatchTable batches={state.eggs} onReview={openReconcile} />
                </DataRegion>
              </>
            ) : null}
            {activeTab === 'quality' ? (
              <>
                <CardHeader header={<SectionHeading title="Quality at a glance" icon={<ShieldCheckmarkRegular />} />} description="Manual quality checks help staff review the collection record." />
                <DataRegion state={previewState} title="Quality checks" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => setActiveTab('collection')}>{t(language, 'recordCollection')}</Button>}>
                  <div className="quality-summary">
                    <Card className="quality-tile"><div className="metric-value">{avgQuality}%</div><Caption1>Average quality rate</Caption1><Badge color="success" appearance="tint">Reference: 90% target</Badge></Card>
                    <Card className="quality-tile"><div className="metric-value">{reconciledCount}/{state.eggs.length}</div><Caption1>Reconciled batches</Caption1><Badge color={reconciledCount === state.eggs.length ? 'success' : 'warning'} appearance="tint">{state.eggs.length - reconciledCount} for review</Badge></Card>
                  </div>
                  <BatchTable batches={state.eggs} onReview={openReconcile} />
                </DataRegion>
              </>
            ) : null}
            {activeTab === 'reconciliation' ? (
              <>
                <CardHeader header={<SectionHeading title="Reconciliation queue" icon={<HistoryRegular />} />} description="Review batch status and preserve a local action history." />
                <DataRegion state={previewState} title="Reconciliation queue" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => setActiveTab('collection')}>{t(language, 'recordCollection')}</Button>}>
                  <BatchTable batches={state.eggs} onReview={openReconcile} />
                </DataRegion>
                <div className="audit-panel">
                  <SectionHeading title={t(language, 'auditHistory')} icon={<HistoryRegular />} />
                  {state.audit.slice(0, 8).map((item) => (
                    <div className="audit-row" key={item.id}>
                      <span className="audit-marker"><CheckmarkRegular /></span>
                      <div><strong>{item.action}</strong><Caption1>{item.detail}</Caption1></div>
                      <Caption1>{item.occurredAt}</Caption1>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </Card>
        </div>
      </Card>
      <div className="page-action-bar"><Caption1>Farm timezone · local records · changes remain on this device.</Caption1></div>

      <AppDialog
        open={confirmBatch !== null}
        title="Confirm batch reconciliation"
        description={confirmBatch ? `Mark ${confirmBatch.id} (${confirmBatch.count} ${confirmBatch.grade} eggs) as reconciled? This adds an entry to your local audit history.` : undefined}
        onClose={() => setConfirmBatch(null)}
        onConfirm={reconcile}
        confirmLabel="Reconcile this batch"
      >
        <Body1>Only reconcile after checking the lot count against your physical record.</Body1>
      </AppDialog>
    </div>
  );
}

function BatchTable({ batches, onReview }: { batches: EggBatch[]; onReview: (batch: EggBatch) => void }) {
  return (
    <div className="table-scroll">
      <Table aria-label="Egg collection batches">
        <TableHeader><TableRow><TableHeaderCell>Batch ID</TableHeaderCell><TableHeaderCell>Grade</TableHeaderCell><TableHeaderCell>Count</TableHeaderCell><TableHeaderCell>Quality</TableHeaderCell><TableHeaderCell>Status</TableHeaderCell><TableHeaderCell>Action</TableHeaderCell></TableRow></TableHeader>
        <TableBody>
          {batches.map((batch) => (
            <TableRow key={batch.id}>
              <TableCell><strong>{batch.id}</strong><br /><Caption1>{batch.collectedAt}</Caption1></TableCell>
              <TableCell>{batch.grade}</TableCell><TableCell>{batch.count}</TableCell>
              <TableCell>{batch.qualityPercent}%</TableCell>
              <TableCell><Badge color={batch.status === 'Reconciled' ? 'success' : 'warning'} appearance="tint">{batch.status}</Badge></TableCell>
              <TableCell>{batch.status === 'Needs review' ? <Button appearance="subtle" onClick={() => onReview(batch)}>Reconcile</Button> : <Caption1>Verified</Caption1>}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function SummaryCard({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <Card className="metric-card"><div className="metric-summary"><span className="metric-icon">{icon}</span><div><div className="metric-value">{value}</div><Caption1 className="metric-note">{label}</Caption1></div></div></Card>;
}
