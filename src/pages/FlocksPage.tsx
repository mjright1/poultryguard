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
  Textarea,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowDownloadRegular,
  CheckmarkRegular,
  ClipboardTaskRegular,
  HeartPulseRegular,
  PeopleRegular,
  SearchRegular,
  ShieldCheckmarkRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import type { TraceCapture } from '../api/types';
import { postBackendFlock } from '../api/backendClient';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, SectionHeading, FormError } from '../components/PagePrimitives';

type FlockTab = 'inventory' | 'health' | 'captures';

export function FlocksPage() {
  const { state, dispatch } = useFarm();
  const farmCtx = resolveActiveFarmContext(state);
  const language = state.settings.language;
  const location = useLocation();
  const previewState = usePreviewState();
  const [activeTab, setActiveTab] = useState<FlockTab>('inventory');
  const [houseFilter, setHouseFilter] = useState('All houses');
  const [breedFilter, setBreedFilter] = useState('All breeds');
  const [flockDialog, setFlockDialog] = useState(false);
  const [healthDialog, setHealthDialog] = useState(false);
  const [captureDialog, setCaptureDialog] = useState(false);
  const [breed, setBreed] = useState('');
  const [birds, setBirds] = useState('');
  const [house, setHouse] = useState(farmCtx.farmHouses[0]?.name ?? 'House 1');
  const [eventFlock, setEventFlock] = useState(farmCtx.farmFlocks[0]?.id ?? state.flocks[0]?.id ?? '');
  const [eventType, setEventType] = useState('Routine observation');
  const [eventNote, setEventNote] = useState('');
  const [capture, setCapture] = useState<TraceCapture | null>(null);
  const [correctedBirds, setCorrectedBirds] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('action') === 'add') setFlockDialog(true);
    const tab = params.get('tab');
    if (tab === 'health' || tab === 'captures' || tab === 'inventory') setActiveTab(tab);
  }, [location.search]);

  const filteredFlocks = useMemo(() => state.flocks.filter((flock) =>
    (houseFilter === 'All houses' || flock.house === houseFilter)
    && (breedFilter === 'All breeds' || flock.breed === breedFilter)), [state.flocks, houseFilter, breedFilter]);
  const totalBirds = state.flocks.reduce((total, flock) => total + flock.birds, 0);
  const meanTarget = state.flocks.length
    ? Math.round(state.flocks.reduce((total, flock) => total + flock.targetPercent, 0) / state.flocks.length)
    : 0;

  const openCapture = (item: TraceCapture) => {
    setCapture(item);
    setCorrectedBirds(String(item.suggestedCount));
    setError('');
    setCaptureDialog(true);
  };

  const saveFlock = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedBirds = Number(birds);
    if (!breed.trim() || !house || !Number.isInteger(parsedBirds) || parsedBirds <= 0) {
      setError('Enter a breed, house, and positive whole-number bird count.');
      return;
    }
    const nextId = `FLOCK-${String.fromCharCode(65 + state.flocks.length)}${state.flocks.length + 1}`;
    dispatch({
      type: 'add-flock',
      flock: { id: nextId, breed: breed.trim(), birds: parsedBirds, house, targetPercent: 90, health: 'Healthy' },
    });
    void postBackendFlock({
      id: nextId,
      farm_id: farmCtx.activeFarmId,
      farm_name: farmCtx.activeFarmName,
      house_name: house,
      breed: breed.trim(),
      bird_count: parsedBirds,
      target_percent: 90,
      health_status: 'Healthy',
    });
    setFlockDialog(false);
    setBreed('');
    setBirds('');
    setError('');
  };

  const saveHealthEvent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!eventFlock || !eventNote.trim()) {
      setError('Select a flock and add an observation before saving.');
      return;
    }
    dispatch({
      type: 'add-health-event',
      event: { id: makeRecordId('health'), flockId: eventFlock, type: eventType, note: eventNote.trim(), recordedAt: 'Today · just now' },
    });
    setHealthDialog(false);
    setEventNote('');
    setError('');
  };

  const saveCapture = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const count = Number(correctedBirds);
    if (!capture || !Number.isInteger(count) || count <= 0) {
      setError('Enter a corrected positive whole-number bird count.');
      return;
    }
    dispatch({
      type: 'correct-capture',
      captureId: capture.id,
      birds: count,
      audit: makeAudit('Flock count corrected', `${capture.flockId} · count set to ${count} after human review`),
    });
    setCaptureDialog(false);
    setCapture(null);
    setError('');
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="FARM WORKSPACE / FLOCK MANAGEMENT"
        title={t(language, 'flocks')}
        description={t(language, 'flocksDescription')}
        action={(
          <div className="page-title__actions">
            <Button appearance="secondary" icon={<ArrowDownloadRegular />} onClick={() => window.print()}>Export flock list</Button>
            <Button appearance="primary" icon={<AddRegular />} onClick={() => setFlockDialog(true)}>{t(language, 'addFlock')}</Button>
          </div>
        )}
      />
      <HeroPanel
        eyebrow="FLOCK INVENTORY · HUMAN-REVIEWED"
        title={`${state.flocks.length} active flocks across the farm`}
        description={`${totalBirds.toLocaleString()} birds recorded · average production ${meanTarget}% of target. Health indicators are observational, not diagnostic.`}
        statusLabel={`${totalBirds.toLocaleString()} Birds`}
        statusDetail={`${meanTarget}% avg target`}
        primaryAction={<Button appearance="primary" icon={<HeartPulseRegular />} onClick={() => setHealthDialog(true)}>{t(language, 'recordHealthEvent')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<ShieldCheckmarkRegular />} onClick={() => setActiveTab('captures')}>{t(language, 'reviewCapture')}</Button>}
      />
      <section className="metric-grid metric-grid--compact" aria-label="Flock summary">
        <MetricSummary label="Active flocks" value={String(state.flocks.length)} icon={<PeopleRegular />} />
        <MetricSummary label="Birds on farm" value={totalBirds.toLocaleString()} icon={<ClipboardTaskRegular />} />
        <MetricSummary label="Average of target" value={`${meanTarget}%`} icon={<SearchRegular />} />
        <MetricSummary label="Captures to review" value={String(state.captures.filter((item) => !item.reviewed).length)} icon={<ShieldCheckmarkRegular />} warning />
      </section>

      <Card className="content-card">
        <TabList selectedValue={activeTab} onTabSelect={(_, data) => {
          if (data.value === 'inventory' || data.value === 'health' || data.value === 'captures') setActiveTab(data.value);
        }} className="page-tabs">
          <Tab value="inventory" icon={<PeopleRegular />}>Flock inventory</Tab>
          <Tab value="health" icon={<HeartPulseRegular />}>Health events</Tab>
          <Tab value="captures" icon={<ShieldCheckmarkRegular />}>Capture review</Tab>
        </TabList>

        {activeTab === 'inventory' ? (
          <>
            <CardHeader
              header={<SectionHeading title="Flock inventory" icon={<PeopleRegular />} />}
              description="Bird counts and production targets are locally maintained records."
            />
            <div className="filters-row">
              <Field label="House">
                <Dropdown value={houseFilter} selectedOptions={[houseFilter]} onOptionSelect={(_, data) => setHouseFilter(data.optionValue ?? 'All houses')}>
                  {['All houses', ...Array.from(new Set([...farmCtx.farmHouses.map((h) => h.name), ...state.flocks.map((f) => f.house)]))].map((option) => <Option key={option} value={option} text={option}>{option}</Option>)}
                </Dropdown>
              </Field>
              <Field label="Breed">
                <Dropdown value={breedFilter} selectedOptions={[breedFilter]} onOptionSelect={(_, data) => setBreedFilter(data.optionValue ?? 'All breeds')}>
                  {['All breeds', ...Array.from(new Set(state.flocks.map((item) => item.breed)))].map((option) => <Option key={option} value={option} text={option}>{option}</Option>)}
                </Dropdown>
              </Field>
            </div>
            <DataRegion state={previewState} title="Flock inventory" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => setFlockDialog(true)}>{t(language, 'addFlock')}</Button>}>
              {filteredFlocks.length === 0 ? <div className="inline-empty"><Body1>No flocks match these filters.</Body1><Button onClick={() => { setHouseFilter('All houses'); setBreedFilter('All breeds'); }}>Clear filters</Button></div> : (
                <div className="table-scroll">
                  <Table aria-label="Flock inventory">
                    <TableHeader>
                      <TableRow>
                        <TableHeaderCell>Flock</TableHeaderCell><TableHeaderCell>Breed</TableHeaderCell><TableHeaderCell>Birds</TableHeaderCell>
                        <TableHeaderCell>House</TableHeaderCell><TableHeaderCell>Production</TableHeaderCell><TableHeaderCell>Health</TableHeaderCell>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredFlocks.map((flock) => (
                        <TableRow key={flock.id}>
                          <TableCell><strong>{flock.id}</strong><br /><Caption1>Active · updated today</Caption1></TableCell>
                          <TableCell>{flock.breed}</TableCell><TableCell>{flock.birds}</TableCell><TableCell>{flock.house}</TableCell>
                          <TableCell><Badge color={flock.targetPercent < 90 ? 'warning' : 'success'} appearance="tint">{flock.targetPercent}% target</Badge></TableCell>
                          <TableCell><Badge color="success" appearance="tint">{flock.health}</Badge></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </DataRegion>
          </>
        ) : null}
        {activeTab === 'health' ? (
          <>
            <CardHeader header={<SectionHeading title={t(language, 'healthEvents')} icon={<HeartPulseRegular />} action={<Button appearance="primary" icon={<AddRegular />} onClick={() => setHealthDialog(true)}>{t(language, 'recordHealthEvent')}</Button>} />} description="Observations support farm review and are not a diagnosis." />
            <DataRegion state={previewState} title="Health events" onRetry={() => undefined} emptyAction={<Button appearance="primary" onClick={() => setHealthDialog(true)}>Record health event</Button>}>
              <div className="record-list">
                {state.healthEvents.map((item) => (
                  <Card key={item.id} className="record-row">
                    <div className="record-row__icon"><HeartPulseRegular /></div>
                    <div className="record-row__main"><strong>{item.type} · {item.flockId}</strong><Caption1>{item.note}</Caption1></div>
                    <Badge appearance="tint" color="informative">{item.recordedAt}</Badge>
                  </Card>
                ))}
              </div>
            </DataRegion>
          </>
        ) : null}
        {activeTab === 'captures' ? (
          <>
            <CardHeader header={<SectionHeading title="Human-correctable traceability captures" icon={<ShieldCheckmarkRegular />} />} description="Suggested counts are estimates. Check the source record and correct before applying." />
            <DataRegion state={previewState} title="Capture review" onRetry={() => undefined} emptyAction={<Button appearance="secondary" onClick={() => setActiveTab('inventory')}>Return to flock inventory</Button>}>
              <div className="record-list">
                {state.captures.map((item) => (
                  <Card key={item.id} className="record-row">
                    <div className="record-row__icon"><ShieldCheckmarkRegular /></div>
                    <div className="record-row__main">
                      <strong>{item.flockId} · Suggested count {item.suggestedCount}</strong>
                      <Caption1>Confidence {item.confidence}% · {item.reviewed ? 'Human reviewed' : 'Review and correct before saving'}</Caption1>
                    </div>
                    {item.reviewed
                      ? <Badge appearance="tint" color="success">Reviewed</Badge>
                      : <Button appearance="primary" icon={<CheckmarkRegular />} onClick={() => openCapture(item)}>{t(language, 'reviewCapture')}</Button>}
                  </Card>
                ))}
              </div>
            </DataRegion>
          </>
        ) : null}
      </Card>

      <AppDialog open={flockDialog} title="Add a flock" description="Create a local inventory record. Counts remain editable by farm staff." onClose={() => { setFlockDialog(false); setError(''); }} actions={null}>
        <form className="dialog-form" onSubmit={saveFlock}>
          <Field label="Breed" required><Input value={breed} onChange={(_, data) => setBreed(data.value)} placeholder="e.g. Kuroiler" /></Field>
          <Field label="Bird count" required validationState="warning" validationMessage="Confirm the physical count before saving.">
            <Input type="number" min="1" value={birds} onChange={(_, data) => setBirds(data.value)} placeholder="Enter whole-number count" />
          </Field>
          <Field label="House" required>
            <Dropdown value={house} selectedOptions={[house]} onOptionSelect={(_, data) => setHouse(data.optionValue ?? farmCtx.farmHouses[0]?.name ?? 'House 1')}>
              {Array.from(new Set([...farmCtx.farmHouses.map((h) => h.name), 'House 1'])).map((item) => <Option key={item} value={item} text={item}>{item}</Option>)}
            </Dropdown>
          </Field>
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions">
            <Button appearance="secondary" type="button" onClick={() => setFlockDialog(false)}>Cancel</Button>
            <Button appearance="primary" type="submit">{t(language, 'addFlock')}</Button>
          </div>
        </form>
      </AppDialog>

      <AppDialog open={healthDialog} title="Record a health observation" description="Record what you observed for review; this tool does not diagnose animal health." onClose={() => { setHealthDialog(false); setError(''); }} actions={null}>
        <form className="dialog-form" onSubmit={saveHealthEvent}>
          <Field label="Flock" required>
            <Dropdown
              value={(() => {
                const chosen = state.flocks.find((f) => f.id === eventFlock);
                return chosen ? `${chosen.id} · ${chosen.breed} (${chosen.house})` : eventFlock;
              })()}
              selectedOptions={eventFlock ? [eventFlock] : []}
              onOptionSelect={(_, data) => setEventFlock(data.optionValue ?? '')}
            >
              {farmCtx.farmFlocks.map((flock) => <Option key={flock.id} value={flock.id} text={`${flock.id} · ${flock.breed} (${flock.house})`}>{flock.id} · {flock.breed} ({flock.house})</Option>)}
            </Dropdown>
          </Field>
          <Field label="Observation type" required>
            <Dropdown value={eventType} selectedOptions={[eventType]} onOptionSelect={(_, data) => setEventType(data.optionValue ?? 'Routine observation')}>
              {['Routine observation', 'Housing check', 'Feed and water', 'Follow-up needed'].map((item) => <Option key={item} value={item} text={item}>{item}</Option>)}
            </Dropdown>
          </Field>
          <Field label="Observation notes" required><Textarea value={eventNote} onChange={(_, data) => setEventNote(data.value)} placeholder="Describe what you observed" /></Field>
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions"><Button appearance="secondary" type="button" onClick={() => setHealthDialog(false)}>Cancel</Button><Button appearance="primary" type="submit">{t(language, 'saveChanges')}</Button></div>
        </form>
      </AppDialog>

      <AppDialog open={captureDialog} title={`Review ${capture?.flockId ?? 'flock'} capture`} description="The confidence label describes an estimate only. Correct the count against your source record." onClose={() => { setCaptureDialog(false); setError(''); }} actions={null}>
        <form className="dialog-form" onSubmit={saveCapture}>
          <Field label="Corrected bird count" required validationState="warning" validationMessage={`Original estimate: ${capture?.suggestedCount ?? 0} birds at ${capture?.confidence ?? 0}% confidence. Please verify.`}>
            <Input type="number" min="1" value={correctedBirds} onChange={(_, data) => setCorrectedBirds(data.value)} />
          </Field>
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions"><Button appearance="secondary" type="button" onClick={() => setCaptureDialog(false)}>Cancel</Button><Button appearance="primary" type="submit">Save corrected flock count</Button></div>
        </form>
      </AppDialog>
    </div>
  );
}

function MetricSummary({ label, value, icon, warning = false }: { label: string; value: string; icon: ReactNode; warning?: boolean }) {
  return (
    <Card className={warning ? 'metric-card metric-card--accent' : 'metric-card'}>
      <div className="metric-summary">
        <span className="metric-icon">{icon}</span>
        <div><div className="metric-value">{value}</div><Caption1 className="metric-note">{label}</Caption1></div>
      </div>
    </Card>
  );
}
