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
  Title3,
} from '@fluentui/react-components';
import {
  ArrowRightRegular,
  CheckmarkRegular,
  ClipboardTaskRegular,
  FoodEggRegular,
  FoodRegular,
  PeopleRegular,
  SparkleRegular,
} from '@fluentui/react-icons';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePreviewState } from '../hooks/usePreviewState';
import { t } from '../i18n/translations';
import { useFarm } from '../state/FarmProvider';
import { makeAudit } from '../utils/records';
import { DataRegion, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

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
        eyebrow="FARM OPERATIONS · 9 DECEMBER 2026"
        title="A steady day across the houses."
        description="Three active flocks are on track. Review today's collections and keep the next farm tasks moving."
        primaryAction={<Button appearance="primary" icon={<FoodEggRegular />} onClick={recordEgg}>{t(language, 'recordCollection')}</Button>}
        secondaryAction={<Button appearance="secondary" icon={<PeopleRegular />} onClick={addFlock}>{t(language, 'addFlock')}</Button>}
      />

      <section className="metric-grid" aria-label="Farm summary">
        <MetricCard label={t(language, 'activeFlocks')} value={String(state.flocks.length)} note="Healthy across all houses" icon={<PeopleRegular />} accent />
        <MetricCard label={t(language, 'todaysEggs')} value={todayEggs.toLocaleString()} note="12% above yesterday" icon={<FoodEggRegular />} />
        <MetricCard label={t(language, 'feedRemaining')} value="486 kg" note="About 7 days of feed" icon={<FoodRegular />} />
        <MetricCard label={t(language, 'openTasks')} value={String(state.taskCount)} note="2 due today · plan your day" icon={<ClipboardTaskRegular />} />
      </section>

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
            description={<Badge appearance="tint" color="warning">{openTasks.length} open · 2 due today</Badge>}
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

      <Card className="collection-note content-card">
        <div className="collection-note__icon"><FoodEggRegular /></div>
        <div>
          <Title3>Next collection · House 1</Title3>
          <Body1>Collection planning estimate is being prepared. Verify the count during your next round.</Body1>
        </div>
        <Badge appearance="tint" color="warning">Estimate · verify on site</Badge>
      </Card>

      <div className="page-action-bar">
        <Caption1>Updated locally · your farm records stay on this device.</Caption1>
        <Button appearance="secondary" icon={<PeopleRegular />} onClick={addFlock}>{t(language, 'addFlock')}</Button>
        <Button appearance="primary" icon={<FoodEggRegular />} onClick={recordEgg}>{t(language, 'recordCollection')}</Button>
      </div>
    </div>
  );
}
