import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Title3,
  ProgressBar,
  Field,
  Textarea,
} from '@fluentui/react-components';
import {
  ArrowRightRegular,
  FoodEggRegular,
  FoodRegular,
  HeartPulseRegular,
  WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { DataRegion, HeroPanel, PageTitle, SectionHeading, FormError } from '../components/PagePrimitives';
import { TrendAreaChart } from '../components/VisualCharts';

export function PredictPage() {
  const { state, dispatch } = useFarm();
  const language = state.settings.language;
  const navigate = useNavigate();
  const previewState = usePreviewState();
  const [inspectionNote, setInspectionNote] = useState('');
  const [inspectionSaved, setInspectionSaved] = useState(false);
  const [inspectionOpen, setInspectionOpen] = useState(false);
  const [error, setError] = useState('');

  const saveInspection = () => {
    if (!inspectionNote.trim()) {
      setError('Add an observation from the housing check before saving.');
      return;
    }
    const flock = state.flocks[0];
    if (!flock) {
      setError('Add a flock before recording a housing observation.');
      return;
    }
    dispatch({
      type: 'add-health-event',
      event: { id: makeRecordId('health'), flockId: flock.id, type: 'Housing check', note: inspectionNote.trim(), recordedAt: 'Today · just now' },
    });
    dispatch({ type: 'add-audit', audit: makeAudit('Forecast follow-up recorded', `Housing observation · ${flock.house}`) });
    setInspectionOpen(false);
    setInspectionNote('');
    setError('');
    setInspectionSaved(true);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="PLANNING / OUTLOOK"
        title={t(language, 'predict')}
        description={t(language, 'predictDescription')}
        action={<Button appearance="secondary" icon={<ArrowRightRegular />} onClick={() => navigate('/flocks')}>Review flock records</Button>}
      />
      <HeroPanel
        eyebrow="SYNTHETIC FARM PLANNING ESTIMATES"
        title="Plan ahead, then verify on site."
        description="These sample estimates support planning only. Compare them with current farm records before acting."
        statusLabel="Planning Outlook"
        statusDetail={`${state.flocks.length} active flocks`}
        primaryAction={<Button appearance="primary" icon={<FoodEggRegular />} onClick={() => navigate('/eggs')}>Open egg ledger</Button>}
        secondaryAction={<Button appearance="secondary" icon={<HeartPulseRegular />} onClick={() => setInspectionOpen(true)}>Record housing check</Button>}
      />
      {inspectionSaved ? <div className="inline-success" role="status">Housing observation saved to flock history.</div> : null}
      <DataRegion
        state={previewState}
        title="Flock estimates"
        onRetry={() => undefined}
        emptyAction={<Button appearance="primary" onClick={() => navigate('/flocks')}>{t(language, 'addFlock')}</Button>}
        emptyMessage="No planning records are available"
      >
        <section className="metric-grid metric-grid--predict" aria-label="Flock estimates">
          <EstimateCard
            title="7-day egg estimate"
            value="1,248"
            unit="eggs"
            note="Across active flocks · next 7 days"
            label="Estimate—not guaranteed"
            disclaimer="Actual production may vary with flock conditions and collection records."
            icon={<FoodEggRegular />}
            tone="accent"
            progress={0.76}
          />
          <EstimateCard
            title="Feed consumption"
            value="166"
            unit="kg/day"
            note="Projected daily use"
            label="Planning estimate"
            disclaimer="Estimate—human review. Adjust for feed type, waste, and flock changes."
            icon={<FoodRegular />}
            tone="neutral"
            progress={0.61}
          />
          <EstimateCard
            title="Heat risk"
            value="Amber"
            unit=""
            note="Monitor house conditions"
            label="Non-diagnostic"
            disclaimer="Inspect housing and verify readings on site. This is not veterinary advice."
            icon={<WeatherSunnyRegular />}
            tone="warning"
            progress={0.5}
          />
        </section>
      </DataRegion>

      <div className="content-grid content-grid--overview">
        <Card className="content-card">
          <CardHeader header={<SectionHeading title="Flock-level planning view" icon={<FoodEggRegular />} />} description="Planning signal only; current records remain the source of truth." />
          <TrendAreaChart
            title="Synthetic 7-day egg trajectory"
            points={[
              { label: 'Mon', value: 172 },
              { label: 'Tue', value: 176 },
              { label: 'Wed', value: 180 },
              { label: 'Thu', value: 178 },
              { label: 'Fri', value: 181 },
              { label: 'Sat', value: 183 },
              { label: 'Sun', value: 178 },
            ]}
          />
          <div className="flock-estimate-list">
            {state.flocks.map((flock) => (
              <div className="flock-estimate-row" key={flock.id}>
                <div><strong>{flock.id}</strong><Caption1>{flock.breed} · {flock.house}</Caption1></div>
                <ProgressBar value={flock.targetPercent / 100} max={1} />
                <Badge appearance="tint" color={flock.targetPercent < 90 ? 'warning' : 'success'}>{flock.targetPercent}% target</Badge>
              </div>
            ))}
          </div>
          <Caption1>Modeled values are synthetic estimates and are not guarantees.</Caption1>
        </Card>
        <Card className="notice-card notice-card--warning">
          <div className="notice-icon"><WeatherSunnyRegular /></div>
          <Title3>Heat risk · Amber</Title3>
          <Body1>Non-diagnostic—inspect housing, shade, water access, and verify readings directly.</Body1>
          <Button appearance="primary" onClick={() => setInspectionOpen(true)}>Record housing check</Button>
        </Card>
      </div>
      <div className="page-action-bar">
        <Caption1>Forecasts are synthetic estimates for planning, not guarantees or veterinary advice.</Caption1>
        <Button appearance="secondary" onClick={() => navigate('/flocks')}>Review flock records</Button>
        <Button appearance="primary" onClick={() => navigate('/eggs')}>Reconcile this week’s eggs</Button>
      </div>

      <AppDialog open={inspectionOpen} title="Record housing check" description="Capture what you observe. The heat indicator is non-diagnostic and should not replace professional advice." onClose={() => { setInspectionOpen(false); setError(''); }} actions={null}>
        <div className="dialog-form">
          <Field label={`Observation for ${state.flocks[0]?.house ?? 'the farm'}`} validationState={inspectionNote.trim() ? 'none' : 'warning'} validationMessage="Describe a direct observation; estimates are not measurements.">
            <Textarea value={inspectionNote} onChange={(_, data) => setInspectionNote(data.value)} placeholder="Note shade, water availability, ventilation, or verified readings." />
          </Field>
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions"><Button appearance="secondary" onClick={() => setInspectionOpen(false)}>Cancel</Button><Button appearance="primary" onClick={saveInspection}>Save housing observation</Button></div>
        </div>
      </AppDialog>
    </div>
  );
}

function EstimateCard({ title, value, unit, note, label, disclaimer, icon, tone, progress }: {
  title: string;
  value: string;
  unit: string;
  note: string;
  label: string;
  disclaimer: string;
  icon: ReactNode;
  tone: 'accent' | 'neutral' | 'warning';
  progress: number;
}) {
  return (
    <Card className={`estimate-card estimate-card--${tone}`}>
      <CardHeader header={<SectionHeading title={title} icon={icon} />} />
      <div className="estimate-value">{value} <span>{unit}</span></div>
      <Caption1>{note}</Caption1>
      <ProgressBar value={progress} max={1} />
      <Badge appearance="tint" color={tone === 'warning' ? 'warning' : 'informative'}>{label}</Badge>
      <Body1 className="estimate-disclaimer">{disclaimer}</Body1>
    </Card>
  );
}
