import { Badge, Button, Dropdown, Input, Option } from '@fluentui/react-components';
import {
  AlertRegular,
  ArrowDownloadRegular,
  ArrowRightRegular,
  ArrowSyncRegular,
  BuildingRegular,
  CameraRegular,
  ChartMultipleRegular,
  CheckmarkCircleFilled,
  DataBarVerticalRegular,
  FlashRegular,
  FoodEggRegular,
  HeartPulseRegular,
  HomeRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  LockClosedRegular,
  PeopleRegular,
  SearchRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  WalletRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ValueChainStrip } from '../components/PagePrimitives';
import { GroupedDualBarChart, TrendAreaChart, type DualBarPoint } from '../components/VisualCharts';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import type { RoleId } from '../rbac/types';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { buildMasterDashboardModel } from '../utils/masterDashboardScope';

type HorizonRange = '1D' | '1W' | '1M' | '1Y' | 'ALL';
type ActivityFilter = 'all' | 'farm' | 'stakeholder' | 'governance';

function moduleIcon(id: 'vision' | 'localvoice' | 'herbal' | 'connect' | 'marketplace' | 'credit-coin' | 'circular-economy') {
  switch (id) {
    case 'vision':
      return <CameraRegular />;
    case 'localvoice':
      return <LocalLanguageRegular />;
    case 'herbal':
      return <LeafTwoRegular />;
    case 'connect':
      return <BuildingRegular />;
    case 'marketplace':
      return <ShoppingBagRegular />;
    case 'credit-coin':
      return <WalletRegular />;
    case 'circular-economy':
      return <ArrowSyncRegular />;
  }
}

function kpiIcon(id: 'farms' | 'houses' | 'birds' | 'eggs' | 'users') {
  switch (id) {
    case 'farms':
      return <HomeRegular />;
    case 'houses':
      return <BuildingRegular />;
    case 'birds':
      return <HeartPulseRegular />;
    case 'eggs':
      return <FoodEggRegular />;
    case 'users':
      return <PeopleRegular />;
  }
}

function kpiTone(id: 'farms' | 'houses' | 'birds' | 'eggs' | 'users') {
  switch (id) {
    case 'farms':
      return 'md-tone--emerald';
    case 'houses':
      return 'md-tone--sky';
    case 'birds':
      return 'md-tone--amber';
    case 'eggs':
      return 'md-tone--purple';
    case 'users':
      return 'md-tone--teal';
  }
}

export function MasterDashboardContent({ embedded = false }: { embedded?: boolean }) {
  const navigate = useNavigate();
  const { actor, users, can, switchRole } = useAuth();
  const { state } = useFarm();

  const [horizon, setHorizon] = useState<HorizonRange>('ALL');
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportNote, setExportNote] = useState('');

  const connect = state.extension.connect ?? SEED_CONNECT_STATE;
  const herbs = state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK;

  const model = useMemo(
    () => buildMasterDashboardModel({ actor, can, state, users, connect, herbs }),
    [actor, can, state, users, connect, herbs],
  );

  const initials = useMemo(() => {
    const parts = (actor?.fullName ?? 'FL').trim().split(/\s+/);
    return parts.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'FL';
  }, [actor?.fullName]);

  const queuedSync = state.syncQueue.filter((item) => item.status === 'Queued').length;
  const totalEggsCollected = state.eggs.reduce((sum, b) => sum + b.count, 0);
  const totalScopedBirds = model.scopedFarms.reduce((sum, farm) => {
    const birdsInFarm = state.flocks
      .filter((f) => (f.farmId ?? 'farm-kawempe-1') === farm.id)
      .reduce((s, f) => s + f.birds, 0);
    return sum + birdsInFarm;
  }, 0);

  const trendPoints = useMemo(() => {
    const base = model.layRatePercent || 90;
    const labelsMap: Record<HorizonRange, string[]> = {
      '1D': ['06:00', '10:00', '14:00', '18:00', '22:00'],
      '1W': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      '1M': ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
      '1Y': ['Q1', 'Q2', 'Q3', 'Q4'],
      ALL: ['Cycle 1', 'Cycle 2', 'Cycle 3', 'Current'],
    };
    const offsetsMap: Record<HorizonRange, number[]> = {
      '1D': [-2, -1, 0, 1, 0],
      '1W': [-4, -2, -1, 0, 1, 1, 2],
      '1M': [-5, -2, 0, 2],
      '1Y': [-8, -4, -1, 2],
      ALL: [-10, -5, -2, 1],
    };
    return labelsMap[horizon].map((label, idx) => ({
      label,
      value: Math.max(60, Math.min(99, base + (offsetsMap[horizon][idx] ?? 0))),
    }));
  }, [horizon, model.layRatePercent]);

  const growthSeries = useMemo<DualBarPoint[]>(() => {
    const baseEggs = Math.max(120, totalEggsCollected || 184);
    const baseFlock = Math.max(100, Math.round((totalScopedBirds || 600) / 5));
    const multipliers =
      horizon === '1D'
        ? [0.72, 0.86, 0.94, 1.0]
        : horizon === '1W'
          ? [0.78, 0.84, 0.92, 0.96, 1.02]
          : [0.68, 0.79, 0.88, 0.95, 1.0];
    const labels =
      horizon === '1D'
        ? ['Morning', 'Midday', 'Afternoon', 'Evening']
        : horizon === '1W'
          ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
          : ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Current'];
    return labels.map((label, idx) => ({
      label,
      primary: Math.round(baseEggs * (multipliers[idx] ?? 1)),
      secondary: Math.round(baseFlock * (0.86 + idx * 0.035)),
    }));
  }, [horizon, totalEggsCollected, totalScopedBirds]);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredActivities = useMemo(() => {
    return model.activities.filter((item) => {
      if (activityFilter !== 'all' && item.category !== activityFilter) return false;
      if (!normalizedSearch) return true;
      return `${item.title} ${item.detail} ${item.actorLabel}`.toLowerCase().includes(normalizedSearch);
    });
  }, [model.activities, activityFilter, normalizedSearch]);

  const filteredAlerts = useMemo(() => {
    if (!normalizedSearch) return model.alerts;
    return model.alerts.filter((a) => `${a.title} ${a.detail}`.toLowerCase().includes(normalizedSearch));
  }, [model.alerts, normalizedSearch]);

  const exportScopedSnapshot = () => {
    if (!model.canExportReport) return;
    const payload = {
      exportedAt: new Date().toISOString(),
      roleId: model.roleId,
      roleName: model.roleName,
      scope: model.scopeBadge,
      kpis: model.kpis,
      alertsCount: model.alerts.length,
    };
    try {
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `flockora-master-dashboard-${model.roleId}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Ignore blob errors under restricted environments
    }
    setExportNote(`Exported ${model.roleName} summary snapshot (${model.scopeBadge}).`);
  };

  return (
    <div className="md-shell">
      {/* Top Header Bar styled after KukuSmart in FLOCKORA Emerald */}
      {!embedded ? (
        <header className="md-header-bar" aria-label="FLOCKORA Master Dashboard header">
          <div className="md-header-brand">
            <span className="md-header-icon" aria-hidden="true">
              <ChartMultipleRegular />
            </span>
            <div>
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#102619' }}>
                FLOCKORA Master Dashboard
              </h1>
              <span style={{ fontSize: 12.5, color: '#536459' }}>
                {model.scopeTitle}
              </span>
            </div>
          </div>

          <div className="md-header-meta">
            <Input
              contentBefore={<SearchRegular />}
              placeholder="Search activities, alerts..."
              value={searchQuery}
              onChange={(_, d) => setSearchQuery(d.value)}
              aria-label="Search Master Dashboard"
              style={{ minWidth: 210 }}
            />
            <Badge appearance="tint" color={state.settings.offlineMode ? 'warning' : 'success'}>
              {state.settings.offlineMode ? 'Offline First Active' : 'System Online'}
            </Badge>
            <Button
              size="small"
              appearance="outline"
              icon={<ArrowDownloadRegular />}
              disabled={!model.canExportReport}
              onClick={exportScopedSnapshot}
            >
              Export Summary
            </Button>
            <span className="md-avatar-badge" title={`${actor?.fullName ?? 'User'} · ${model.roleName}`}>
              {initials}
            </span>
          </div>
        </header>
      ) : null}

      {/* 8. Role-Based Dashboard Scope Banner & Multi-Role Switcher */}
      <section className="md-role-scope-bar" aria-label="Role-based dashboard scope">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Badge appearance="filled" color="success">
            {model.roleName} · {model.scopeBadge}
          </Badge>
          <span style={{ fontSize: 13, color: '#1c3b28', fontWeight: 500 }}>
            {model.scopeDescription}
          </span>
        </div>
        {actor && actor.approvedRoleIds.length > 1 ? (
          <Dropdown
            aria-label="Switch dashboard role perspective"
            value={ROLE_DEFINITIONS[actor.activeRoleId].name}
            selectedOptions={[actor.activeRoleId]}
            onOptionSelect={(_, d) => {
              if (d.optionValue) switchRole(d.optionValue as RoleId);
            }}
            style={{ minWidth: 210 }}
          >
            {actor.approvedRoleIds.map((rId) => (
              <Option key={rId} value={rId} text={ROLE_DEFINITIONS[rId].name}>
                {ROLE_DEFINITIONS[rId].name}
              </Option>
            ))}
          </Dropdown>
        ) : null}
      </section>

      {exportNote ? (
        <div className="md-status-row" role="status">
          <span style={{ color: '#15803d', fontWeight: 600 }}>{exportNote}</span>
          <Button size="small" appearance="subtle" onClick={() => setExportNote('')}>
            Dismiss
          </Button>
        </div>
      ) : null}

      {/* 1. Overview Statistics (Role-Scoped: Farms, Houses, Birds, Eggs, Users) */}
      <section className="md-kpi-strip" aria-label="Overview Statistics">
        {model.kpis.map((item) => (
          <button
            key={item.id}
            type="button"
            className={item.restricted ? 'md-kpi-tile md-kpi-tile--locked' : 'md-kpi-tile'}
            onClick={() => navigate(item.route)}
          >
            <div className="md-kpi-top">
              <span style={{ fontSize: 12, fontWeight: 700, color: '#536459', textTransform: 'uppercase' }}>
                {item.label}
              </span>
              <span className={`md-kpi-badge-icon ${kpiTone(item.id)}`}>
                {item.restricted ? <LockClosedRegular /> : kpiIcon(item.id)}
              </span>
            </div>
            <strong className="md-kpi-num">{item.value}</strong>
            <span style={{ fontSize: 12, color: item.restricted ? '#64748b' : '#15803d', fontWeight: 600 }}>
              {item.sublabel}
            </span>
          </button>
        ))}
      </section>

      {/* Main 2-Column Bento Layout matching KukuSmart visual rhythm */}
      <div className="md-bento-main">
        {/* LEFT COLUMN: 2a. Health & Production Score + Time Ranges + Sub-cards + 6. System Health */}
        <div className="md-left-col">
          <section className="md-card" aria-label="Production and health overview card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="md-kpi-badge-icon md-tone--emerald">
                  <HeartPulseRegular />
                </span>
                <div>
                  <strong style={{ display: 'block', fontSize: 14, color: '#102619' }}>
                    Performance Monitor
                  </strong>
                  <span style={{ fontSize: 11.5, color: '#5b6c61' }}>
                    {model.scopeBadge}
                  </span>
                </div>
              </div>
              <Badge appearance="tint" color="success">
                LIVE LOCAL
              </Badge>
            </div>

            <div className="md-score-hero">
              <span className="md-score-value">{model.primaryMetricValue}</span>
              <Badge appearance="filled" color="success">
                {model.primaryMetricDelta}
              </Badge>
            </div>
            <span style={{ fontSize: 12.5, color: '#536459', marginTop: -6 }}>
              {model.primaryMetricLabel}
            </span>

            {model.canViewProductionChart ? (
              <TrendAreaChart
                title="Production and health trajectory"
                points={trendPoints}
                unit="%"
                height={138}
              />
            ) : (
              <div className="md-status-row" style={{ background: '#f8fafc' }}>
                <LockClosedRegular style={{ color: '#64748b' }} />
                <span style={{ fontSize: 12.5, color: '#475569' }}>
                  Private farm trajectory hidden for {model.roleName}.
                </span>
              </div>
            )}

            <div className="md-range-pills" role="group" aria-label="Time horizon selector">
              {(['1D', '1W', '1M', '1Y', 'ALL'] as HorizonRange[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  className={horizon === h ? 'md-range-pill md-range-pill--active' : 'md-range-pill'}
                  onClick={() => setHorizon(h)}
                >
                  {h}
                </button>
              ))}
            </div>
          </section>

          <div className="md-submetric-pair">
            <div className="md-submetric-box">
              <span className="md-kpi-badge-icon md-tone--sky">
                <DataBarVerticalRegular />
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#5b6c61' }}>LAY &amp; ACTIVITY</span>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <strong style={{ fontSize: 20, color: '#102619' }}>
                  {model.canViewProductionChart ? `${model.layRatePercent}%` : '—'}
                </strong>
                <Badge appearance="tint" color={model.layStatusLabel === 'Optimal' ? 'success' : 'warning'}>
                  {model.canViewProductionChart ? model.layStatusLabel : 'Scoped'}
                </Badge>
              </div>
            </div>

            <div className="md-submetric-box">
              <span className="md-kpi-badge-icon md-tone--amber">
                <FoodEggRegular />
              </span>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#5b6c61' }}>WATER STOCK</span>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <strong style={{ fontSize: 20, color: '#102619' }}>
                  {model.canViewProductionChart ? `${model.waterStockPercent}%` : '—'}
                </strong>
                <Badge appearance="tint" color={model.waterStatusLabel === 'Good' ? 'success' : 'warning'}>
                  {model.canViewProductionChart ? model.waterStatusLabel : 'Scoped'}
                </Badge>
              </div>
            </div>
          </div>

          {/* 6. System Health: Backend, Database, Camera Services & Sync */}
          <section className="md-card" aria-label="System Health">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <ShieldCheckmarkRegular style={{ color: '#15803d', fontSize: 18 }} />
                <strong style={{ fontSize: 14, color: '#102619' }}>System Health</strong>
              </div>
              <Button size="small" appearance="subtle" onClick={() => navigate('/sync')}>
                Sync Console
              </Button>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              <div className="md-status-row">
                <span style={{ fontSize: 13, fontWeight: 600 }}>Backend Auth &amp; RBAC</span>
                <Badge appearance="tint" color="success">
                  <CheckmarkCircleFilled style={{ marginRight: 4 }} /> Enforced
                </Badge>
              </div>
              <div className="md-status-row">
                <span style={{ fontSize: 13, fontWeight: 600 }}>Database &amp; Local Store</span>
                <Badge appearance="tint" color="success">IndexedDB Ready</Badge>
              </div>
              <div className="md-status-row">
                <span style={{ fontSize: 13, fontWeight: 600 }}>Camera &amp; CV Engine</span>
                <Badge appearance="tint" color="informative">Browser CV / FastAPI Ready</Badge>
              </div>
              <div className="md-status-row">
                <span style={{ fontSize: 13, fontWeight: 600 }}>Synchronization Status</span>
                <Badge
                  appearance="tint"
                  color={queuedSync > 0 ? 'warning' : 'success'}
                >
                  {queuedSync > 0 ? `${queuedSync} queued` : 'Up to date'}
                </Badge>
              </div>
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: 3. System Modules + 2b. Growth Chart + 4. Recent Activities + 5. Alerts + 7. Quick Actions */}
        <div className="md-right-col">
          {/* 3. System Modules */}
          <section className="md-card" aria-label="System Modules">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 15, color: '#102619' }}>System Modules</strong>
              <span style={{ fontSize: 12, color: '#536459' }}>
                Module access adapts automatically to {model.roleName} permissions
              </span>
            </div>
            <div className="md-modules-grid">
              {model.modules.map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  className="md-module-tile"
                  disabled={!mod.allowed}
                  onClick={() => navigate(mod.route)}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className={`md-kpi-badge-icon md-tone--${mod.tone}`}>
                      {mod.allowed ? moduleIcon(mod.id) : <LockClosedRegular />}
                    </span>
                    <ArrowRightRegular style={{ color: '#64748b' }} />
                  </div>
                  <strong style={{ fontSize: 13.5, color: '#102619' }}>{mod.title}</strong>
                  <span style={{ fontSize: 11.5, color: '#5b6c61' }}>{mod.subtitle}</span>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: mod.allowed ? '#15803d' : '#64748b' }}>
                    {mod.allowed ? `${mod.statLabel}: ${mod.statValue}` : 'Restricted by RBAC'}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* 2b. Farm Performance: Production Trends, Flock Growth & Egg Collection */}
          <section className="md-card" aria-label="Farm Performance Trends">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <strong style={{ fontSize: 15, color: '#102619' }}>
                  Farm Performance ({horizon})
                </strong>
                <span style={{ display: 'block', fontSize: 12, color: '#536459' }}>
                  Production trends, flock growth index, and egg collection within authorized scope
                </span>
              </div>
              {can('view', 'production_intelligence').allowed ? (
                <Button size="small" appearance="outline" onClick={() => navigate('/predict')}>
                  Full Analytics →
                </Button>
              ) : null}
            </div>

            {model.canViewProductionChart ? (
              <GroupedDualBarChart
                title="Egg Collection vs Flock Growth Index"
                primaryLabel="Eggs Collected"
                secondaryLabel="Flock Growth Index"
                data={growthSeries}
              />
            ) : (
              <div className="md-status-row" style={{ background: '#f8fafc', padding: 16 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#475569' }}>
                  <LockClosedRegular />
                  Farm production charts are restricted for <strong>{model.roleName}</strong> unless farmer consent is active.
                </span>
                <Button size="small" appearance="outline" onClick={() => navigate('/partners')}>
                  Request Access
                </Button>
              </div>
            )}
          </section>

          {/* 4. Recent Activities + 5. Alerts and Notifications */}
          <div className="md-two-col">
            <section className="md-card" aria-label="Recent Activities">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ArrowSyncRegular style={{ color: '#15803d', fontSize: 18 }} />
                  <strong style={{ fontSize: 14.5, color: '#102619' }}>Recent Activities</strong>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  {(['all', 'farm', 'stakeholder', 'governance'] as ActivityFilter[]).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      className={activityFilter === cat ? 'md-range-pill md-range-pill--active' : 'md-range-pill'}
                      style={{ padding: '4px 8px', textTransform: 'capitalize' }}
                      onClick={() => setActivityFilter(cat)}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="activity-feed-list">
                {filteredActivities.length === 0 ? (
                  <div className="md-status-row">
                    <span style={{ fontSize: 12.5, color: '#536459' }}>
                      No matching activities inside your {model.scopeBadge}.
                    </span>
                  </div>
                ) : (
                  filteredActivities.slice(0, 5).map((act) => (
                    <div key={act.id} className="activity-feed-row">
                      <span className="activity-icon activity-icon--green">
                        <ChartMultipleRegular />
                      </span>
                      <div className="activity-feed-text">
                        <strong>{act.title}</strong>
                        <span>{act.time} · {act.actorLabel} · {act.detail}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <section className="md-card" aria-label="Alerts and Notifications">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <AlertRegular style={{ color: '#d97706', fontSize: 18 }} />
                  <strong style={{ fontSize: 14.5, color: '#102619' }}>Alerts &amp; Pending Approvals</strong>
                </div>
                <Badge appearance="filled" color="warning">
                  {filteredAlerts.length}
                </Badge>
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                {filteredAlerts.slice(0, 4).map((alert) => (
                  <div key={alert.id} className={`md-alert-item md-alert-item--${alert.severity}`}>
                    <div style={{ display: 'grid', gap: 2 }}>
                      <strong style={{ fontSize: 12.5, color: '#102619', display: 'flex', alignItems: 'center', gap: 5 }}>
                        <WarningRegular /> {alert.title}
                      </strong>
                      <span style={{ fontSize: 11.5, color: '#475569' }}>{alert.detail}</span>
                    </div>
                    <Button size="small" appearance="subtle" onClick={() => navigate(alert.route)}>
                      {alert.actionLabel}
                    </Button>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* 7. Quick Actions (Permission-Gated) */}
          <section className="md-card" aria-label="Quick Actions">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <FlashRegular style={{ color: '#d97706', fontSize: 18 }} />
                <strong style={{ fontSize: 15, color: '#102619' }}>Quick Actions</strong>
              </div>
              <span style={{ fontSize: 12, color: '#536459' }}>
                Enabled strictly by {model.roleName} permissions
              </span>
            </div>

            <div className="md-quick-grid">
              {model.quickActions.map((qa) => (
                <button
                  key={qa.id}
                  type="button"
                  className="md-quick-btn"
                  disabled={!qa.allowed}
                  onClick={() => navigate(qa.route)}
                >
                  <span className={`md-kpi-badge-icon md-tone--${qa.tone}`}>
                    {qa.allowed ? <FlashRegular /> : <LockClosedRegular />}
                  </span>
                  <div style={{ display: 'grid', gap: 2 }}>
                    <strong style={{ fontSize: 13, color: '#102619' }}>{qa.label}</strong>
                    <span style={{ fontSize: 11.5, color: qa.allowed ? '#536459' : '#b45309' }}>
                      {qa.allowed ? qa.description : qa.lockedReason}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      {!embedded ? <ValueChainStrip /> : null}
    </div>
  );
}

export function MasterDashboardPage() {
  return <MasterDashboardContent embedded={false} />;
}
