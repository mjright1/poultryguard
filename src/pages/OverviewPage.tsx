import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@fluentui/react-components';
import {
  ArrowRightRegular,
  CheckmarkRegular,
  ClipboardTaskRegular,
  DataBarVerticalRegular,
  FoodEggRegular,
  FoodRegular,
  PeopleRegular,
  SparkleRegular,
} from '@fluentui/react-icons';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { calculateTrustScore } from '../finance/agriCredit';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { makeAudit } from '../utils/records';
import { DataRegion, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';
import { BarChartVisual, RadialGauge, SegmentedStrip } from '../components/VisualCharts';

function MetricCard({ label, value, note, icon, accent = false }: {
  label: string;
  value: string;
  note: string;
  icon: ReactNode;
  accent?: boolean;
}) {
  return (
    <Card className={accent ? 'metric-card metric-card--accent' : 'metric-card'}>
      <CardHeader
        image={<span className="metric-icon">{icon}</span>}
        header={<Caption1 className="metric-label">{label}</Caption1>}
        description={<span className="metric-value">{value}</span>}
      />
      <Caption1 className="metric-note">{note}</Caption1>
    </Card>
  );
}

export function OverviewPage() {
  const { state, dispatch } = useFarm();
  const language = state.settings.language;
  const navigate = useNavigate();
  const previewState = usePreviewState();
  const todayEggs = state.eggs.filter((batch) => batch.collectedAt.startsWith('Today')).reduce((total, batch) => total + batch.count, 0);
  const openTasks = state.tasks.filter((task) => !task.completed);

  const totalBirds = state.flocks.reduce((sum, f) => sum + f.birds, 0);
  const avgLayTarget = state.flocks.length
    ? Math.round(state.flocks.reduce((sum, f) => sum + f.targetPercent, 0) / state.flocks.length)
    : 0;
  const avgEggQuality = state.eggs.length
    ? Math.round(state.eggs.reduce((sum, b) => sum + b.qualityPercent, 0) / state.eggs.length)
    : 0;
  const reconciledEggs = state.eggs.filter((b) => b.status === 'Reconciled').reduce((s, b) => s + b.count, 0);
  const reviewEggs = state.eggs.filter((b) => b.status === 'Needs review').reduce((s, b) => s + b.count, 0);
  const trustScore = calculateTrustScore(state).score;

  const addFlock = () => navigate('/flocks?action=add');
  const recordEgg = () => navigate('/eggs?action=capture');

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow={t(language, 'todayAtFarm')}
        title={`${t(language, 'goodMorning')}, ${state.settings.profileName.split(' ')[0]}`}
        description={t(language, 'overviewSubtitle')}
        action={<Badge appearance="tint" color="success" icon={<SparkleRegular />}>{t(language, 'systemStatus')}</Badge>}
      />
      <HeroPanel
        eyebrow="FLOCKORA INTELLIGENCE · VISUAL FARM OVERVIEW"
        title="Live flock pulse at a glance."
        description={`${totalBirds.toLocaleString()} birds across ${state.flocks.length} flocks · Offline-capable & consent-secured.`}
        primaryAction={<Button appearance="primary" icon={<FoodEggRegular />} onClick={recordEgg}>{t(language, 'recordCollection')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<PeopleRegular />} onClick={addFlock}>{t(language, 'addFlock')}</Button>}
      />

      {/* Visual KPI Gauges */}
      <section className="visual-gauge-grid" aria-label="Visual performance gauges">
        <RadialGauge value={trustScore} label="FLOCKORA Trust Score" sublabel="Biological collateral index" unit="/100" tone="brand" />
        <RadialGauge value={avgLayTarget} label="Avg Lay Target" sublabel={`${state.flocks.length} active flocks`} tone="brand" />
        <RadialGauge value={avgEggQuality} label="Egg Quality" sublabel={`${todayEggs} eggs today`} tone="accent" />
        <RadialGauge
          value={state.extension.houses.filter((h) => h.humidity <= 70).length}
          max={Math.max(state.extension.houses.length, 1)}
          label="Climate Optimal Houses"
          sublabel={`${state.extension.houses.length} houses monitored`}
          unit={`/${state.extension.houses.length}`}
          tone="warning"
        />
      </section>

      <section className="metric-grid" aria-label="Farm summary">
        <MetricCard label={t(language, 'activeFlocks')} value={String(state.flocks.length)} note={`${totalBirds.toLocaleString()} total birds`} icon={<PeopleRegular />} accent />
        <MetricCard label={t(language, 'todaysEggs')} value={todayEggs.toLocaleString()} note={`${state.eggs.length} batches logged`} icon={<FoodEggRegular />} />
        <MetricCard label={t(language, 'feedRemaining')} value="486 kg" note="Sample estimate · ~7 days" icon={<FoodRegular />} />
        <MetricCard label={t(language, 'openTasks')} value={String(state.taskCount)} note={`${openTasks.length} active tasks`} icon={<ClipboardTaskRegular />} />
      </section>

      {/* Graphical Flock & Egg Charts */}
      <div className="content-grid content-grid--two">
        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Birds by Flock & House" icon={<DataBarVerticalRegular />} />}
            description="Visual flock population distribution"
          />
          <BarChartVisual
            title="Birds per flock"
            data={state.flocks.map((f, i) => ({
              label: f.id,
              sublabel: f.house,
              value: f.birds,
              tone: i % 2 === 1 ? 'accent' : 'brand',
            }))}
          />
        </Card>

        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Egg Ledger Reconciliation Split" icon={<FoodEggRegular />} />}
            description="Confirmed vs pending human review"
          />
          <BarChartVisual
            title="Egg batch counts"
            data={state.eggs.slice(0, 5).map((b) => ({
              label: b.id.slice(-6),
              sublabel: b.grade,
              value: b.count,
              tone: b.status === 'Reconciled' ? 'brand' : 'warning',
            }))}
          />
          <div style={{ marginTop: 10 }}>
            <SegmentedStrip
              segments={[
                { label: 'Reconciled eggs', value: reconciledEggs, color: '#2f7d4a' },
                { label: 'Needs review', value: reviewEggs, color: '#e09f3e' },
              ]}
            />
          </div>
        </Card>
      </div>

      <div className="content-grid content-grid--overview">
        <Card className="content-card">
          <CardHeader
            header={<SectionHeading title="Flock overview" icon={<PeopleRegular />} action={<Button appearance="subtle" icon={<ArrowRightRegular />} onClick={() => navigate('/flocks')}>{t(language, 'viewAllFlocks')}</Button>} />}
            description="Production compared with each flock’s target."
          />
          <DataRegion
            state={previewState}
            title="Flock overview"
            onRetry={() => undefined}
            emptyAction={<Button appearance="primary" onClick={addFlock}>{t(language, 'addFlock')}</Button>}
          >
            <div className="table-scroll">
              <Table aria-label="Flock overview table">
                <TableHeader>
                  <TableRow>
                    <TableHeaderCell>Flock</TableHeaderCell>
                    <TableHeaderCell>Birds</TableHeaderCell>
                    <TableHeaderCell>Lay rate</TableHeaderCell>
                    <TableHeaderCell>Health</TableHeaderCell>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {state.flocks.map((flock) => (
                    <TableRow key={flock.id}>
                      <TableCell><strong>{flock.id}</strong><br /><Caption1>{flock.breed} · {flock.house}</Caption1></TableCell>
                      <TableCell>{flock.birds}</TableCell>
                      <TableCell>{flock.targetPercent}% of target</TableCell>
                      <TableCell><Badge color="success" appearance="tint">{flock.health}</Badge></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </DataRegion>
        </Card>

        <Card className="content-card task-card">
          <CardHeader
            header={<SectionHeading title="Today’s priorities" icon={<ClipboardTaskRegular />} />}
            description={<Badge appearance="tint" color="warning">{openTasks.length} open</Badge>}
          />
          <div className="task-list">
            {openTasks.length === 0
              ? <Body1>All farm priorities are complete.</Body1>
              : openTasks.slice(0, 3).map((task) => (
                <div className="task-row" key={task.id}>
                  <div className="task-row__icon"><ClipboardTaskRegular /></div>
                  <div className="task-row__body">
                    <strong>{task.title}</strong>
                    <Caption1>{task.detail} · Due {task.due}</Caption1>
                  </div>
                  <Button
                    appearance="subtle"
                    icon={<CheckmarkRegular />}
                    aria-label={`Complete ${task.title}`}
                    title={`Complete ${task.title}`}
                    onClick={() => dispatch({
                      type: 'complete-task',
                      taskId: task.id,
                      audit: makeAudit('Task completed', task.title),
                    })}
                  />
                </div>
              ))}
          </div>
          <Button appearance="subtle" icon={<ArrowRightRegular />} onClick={() => navigate('/sync')}>Review activity queue</Button>
        </Card>
      </div>

      <div className="page-action-bar">
        <Caption1>Offline-ready · All farm records persisted on this device.</Caption1>
        <Button appearance="secondary" icon={<PeopleRegular />} onClick={addFlock}>{t(language, 'addFlock')}</Button>
        <Button appearance="primary" icon={<FoodEggRegular />} onClick={recordEgg}>{t(language, 'recordCollection')}</Button>
      </div>
    </div>
  );
}
