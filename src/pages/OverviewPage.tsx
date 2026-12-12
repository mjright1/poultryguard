import { Badge, Button, Card, Dropdown, Option } from '@fluentui/react-components';
import {
  ArrowRightRegular,
  ArrowSyncRegular,
  BookOpenRegular,
  BuildingRegular,
  CalendarLtrRegular,
  CameraRegular,
  ChartMultipleRegular,
  CheckmarkCircleFilled,
  FlashRegular,
  FoodEggRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  ShieldCheckmarkRegular,
  ShoppingBagRegular,
  VideoClipRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchLiveWeather, readCachedWeather, type LiveWeatherSnapshot, type WeatherIconKind } from '../api/weatherClient';
import {
  HeroPanel,
  ModuleShowcaseCard,
  SystemHealthPanel,
  ValueChainStrip,
} from '../components/PagePrimitives';
import { GroupedDualBarChart, type DualBarPoint } from '../components/VisualCharts';
import { calculateTrustScore } from '../finance/agriCredit';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import { LANGUAGE_METADATA } from '../i18n/translations';
import type { Language } from '../api/types';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

function WeatherIllustration({ kind }: { kind: WeatherIconKind }) {
  return (
    <svg width="56" height="44" viewBox="0 0 64 48" aria-hidden="true">
      {kind !== 'cloudy' && (
        <g>
          <circle cx="24" cy="20" r="10" fill="#fbbf24" />
          <g stroke="#f59e0b" strokeWidth="2.5" strokeLinecap="round">
            <line x1="24" y1="3" x2="24" y2="7" />
            <line x1="11" y1="9" x2="14" y2="12" />
            <line x1="6" y1="20" x2="10" y2="20" />
            <line x1="36" y1="9" x2="33" y2="12" />
          </g>
        </g>
      )}
      {kind !== 'sunny' && (
        <path
          d="M22 38h24a8 8 0 0 0 1.4-15.88A11 11 0 0 0 26 20.5 7.5 7.5 0 0 0 22 38Z"
          fill="#e2edf8"
          stroke="#b9d1ea"
          strokeWidth="1.5"
        />
      )}
      {(kind === 'rain' || kind === 'storm') && (
        <g stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round">
          <line x1="28" y1="41" x2="26" y2="46" />
          <line x1="36" y1="41" x2="34" y2="46" />
          <line x1="44" y1="41" x2="42" y2="46" />
        </g>
      )}
    </svg>
  );
}

function KpiRoosterIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#fff7ed" />
      <path d="M18 35c0-6 3-11 8-12l3-4c2-1 4 0 4 2 2 1 3 3 2 5l-2 2c1 5-3 10-9 10-4 0-6-1-6-3Z" fill="#c2591b" />
      <path d="M27 14c0-2 2-4 4-3 1-1 3 0 3 2 1 0 2 2 1 3h-8Z" fill="#dc2626" />
      <circle cx="30" cy="18" r="1.3" fill="#1f2937" />
      <path d="M35 19l4 1-4 1.5Z" fill="#f59e0b" />
      <path d="M22 37v4M27 37v4" stroke="#d97706" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function KpiEggIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#fff7ed" />
      <path
        d="M24 9c6.5 0 11 9.5 11 16.5C35 32.5 30.2 38 24 38S13 32.5 13 25.5C13 18.5 17.5 9 24 9Z"
        fill="#f4a24c"
      />
      <ellipse cx="20" cy="19" rx="2.5" ry="5" transform="rotate(-18 20 19)" fill="#fde6c4" opacity="0.85" />
    </svg>
  );
}

function KpiChartIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#eff6ff" />
      <rect x="13" y="25" width="5" height="11" rx="1.5" fill="#60a5fa" />
      <rect x="21" y="20" width="5" height="16" rx="1.5" fill="#3b82f6" />
      <rect x="29" y="14" width="5" height="22" rx="1.5" fill="#1d4ed8" />
      <path d="M12 21l9-6 6 3 9-8" fill="none" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function KpiBarnIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#f5f3ff" />
      <path d="M10 23L24 12l14 11v14H10V23Z" fill="#7c5cdb" />
      <path d="M10 23L24 12l14 11" fill="none" stroke="#5b3cc4" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="19" y="26" width="10" height="11" rx="1.5" fill="#ede9fe" />
    </svg>
  );
}

function KpiUsersIcon() {
  return (
    <svg width="42" height="42" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#eff6ff" />
      <circle cx="20" cy="19" r="5" fill="#2563eb" />
      <path d="M11 33c0-4.5 4-7.5 9-7.5s9 3 9 7.5" fill="#3b82f6" />
      <circle cx="31" cy="20" r="4" fill="#60a5fa" />
      <path d="M27 33c1-3.2 3.6-5.2 7-5.2 2.4 0 4.5 1.2 5 3.2" fill="#60a5fa" />
    </svg>
  );
}

function UgandaFlagMini() {
  return (
    <span className="ug-flag-mini" aria-hidden="true">
      <span style={{ background: '#111827' }} />
      <span style={{ background: '#facc15' }} />
      <span style={{ background: '#dc2626' }} />
    </span>
  );
}

const QUICK_LANGS: Array<{ code: Language; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'lg', label: 'Luganda' },
  { code: 'nyn', label: 'Runyankole' },
  { code: 'ttj', label: 'Rutooro' },
];

export function OverviewPage() {
  const { state, dispatch } = useFarm();
  const { actor, users, can } = useAuth();
  const navigate = useNavigate();

  const [viewMode, setViewMode] = useState<'farmer' | 'ecosystem'>('farmer');
  const [range, setRange] = useState<'7d' | '14d' | '30d'>('30d');
  const [liveWeather, setLiveWeather] = useState<LiveWeatherSnapshot | null>(() => readCachedWeather());

  useEffect(() => {
    const farmLoc = state.extension.locations[0];
    const lat = farmLoc?.latitude ?? 0.3476;
    const lon = farmLoc?.longitude ?? 32.5825;
    const cityLabel = state.settings.farmName.includes('Kampala') ? 'Kampala' : 'Kampala · Farm';
    let cancelled = false;
    void fetchLiveWeather(lat, lon, cityLabel).then((res) => {
      if (!cancelled && res) setLiveWeather(res);
    });
    return () => {
      cancelled = true;
    };
  }, [state.extension.locations, state.settings.farmName]);

  const firstName = (actor?.fullName ?? state.settings.profileName).split(' ')[0] || 'Farmer';
  const totalBirds = state.flocks.reduce((sum, f) => sum + f.birds, 0);
  const todayEggs = state.eggs
    .filter((b) => b.collectedAt.startsWith('Today'))
    .reduce((sum, b) => sum + b.count, 0);
  const avgLayTarget = state.flocks.length
    ? Math.round(state.flocks.reduce((sum, f) => sum + f.targetPercent, 0) / state.flocks.length)
    : 0;
  const healthyRatio = state.flocks.length
    ? state.flocks.filter((f) => f.health === 'Healthy').length / state.flocks.length
    : 1;
  const activeHousesCount = Math.max(1, state.extension.houses.length);
  const trustScore = calculateTrustScore(state).score;
  const queuedSync = state.syncQueue.filter((item) => item.status === 'Queued').length;
  const visionSessions = state.extension.visionSessions ?? [];
  const herbs = state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK;
  const connect = state.extension.connect ?? SEED_CONNECT_STATE;
  const canManageAdmin = can('view', 'rbac_users_roles').allowed;

  const formattedDate = useMemo(() => {
    try {
      return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return 'Today';
    }
  }, []);

  const fallbackWeather = state.extension.weather[0];
  const displayTemp = liveWeather?.temperatureC ?? fallbackWeather?.temperature ?? 24;
  const displayCondition = liveWeather?.condition ?? 'Partly Cloudy';
  const displayWeatherLocation = liveWeather?.locationName ?? 'Kampala';

  const performanceSeries = useMemo<DualBarPoint[]>(() => {
    const bucketLabels = range === '7d'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : range === '14d'
        ? ['Day 1', 'Day 3', 'Day 5', 'Day 7', 'Day 9', 'Day 11', 'Day 14']
        : ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5', 'Wk 6', 'Today'];
    const baseEggs = Math.max(160, todayEggs || 184);
    const baseBirdsIndex = Math.max(120, Math.round(totalBirds / 5));
    const multipliers = [0.76, 0.88, 0.94, 0.91, 1.04, 0.96, 1.0];
    return bucketLabels.map((label, idx) => ({
      label,
      primary: Math.round(baseEggs * multipliers[idx]!),
      secondary: Math.round(baseBirdsIndex * (0.88 + idx * 0.02)),
    }));
  }, [range, todayEggs, totalBirds]);

  const activityItems = useMemo(() => {
    return state.audit.slice(0, 5).map((entry, idx) => {
      const lower = `${entry.action} ${entry.detail}`.toLowerCase();
      let toneClass = 'activity-icon--green';
      let icon = <FoodEggRegular />;
      if (lower.includes('vision') || lower.includes('flock') || lower.includes('camera')) {
        toneClass = 'activity-icon--blue';
        icon = <VideoClipRegular />;
      } else if (lower.includes('herb')) {
        toneClass = 'activity-icon--teal';
        icon = <LeafTwoRegular />;
      } else if (lower.includes('market') || lower.includes('order') || lower.includes('credit')) {
        toneClass = 'activity-icon--amber';
        icon = <ShoppingBagRegular />;
      } else if (idx === 1) {
        toneClass = 'activity-icon--blue';
        icon = <VideoClipRegular />;
      }
      return {
        id: entry.id,
        title: entry.action,
        subtitle: entry.detail,
        time: entry.occurredAt,
        toneClass,
        icon,
      };
    });
  }, [state.audit]);

  return (
    <div className="dashboard-canvas">
      {/* Mode Switcher Bar: Farmer Dashboard vs FLOCKORA Master Control Board */}
      <div className="dashboard-mode-bar">
        <div className="dashboard-mode-pills" role="tablist" aria-label="Dashboard view selector">
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'farmer'}
            className={viewMode === 'farmer' ? 'mode-pill-btn mode-pill-btn--active' : 'mode-pill-btn'}
            onClick={() => setViewMode('farmer')}
          >
            Farmer Command View
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === 'ecosystem'}
            className={viewMode === 'ecosystem' ? 'mode-pill-btn mode-pill-btn--active' : 'mode-pill-btn'}
            onClick={() => setViewMode('ecosystem')}
          >
            FLOCKORA Master Control Board
          </button>
        </div>
        <Badge appearance="tint" color="success">
          {ROLE_DEFINITIONS[actor?.activeRoleId ?? 'farmer'].name} · {state.settings.farmName}
        </Badge>
      </div>

      {viewMode === 'farmer' ? (
        <>
          {/* 1. Hero Banner + Date & Live Weather Stack */}
          <section className="overview-top-grid" aria-label="Welcome and farm weather summary">
            <div className="overview-hero-banner">
              <img
                src={assetUrl('images/hero-chickens.jpg')}
                alt="Healthy brown hens in poultry house"
                className="overview-hero-bg"
              />
              <div className="overview-hero-scrim" />
              <div className="overview-hero-content">
                <h1>Welcome back, {firstName}!</h1>
                <p className="overview-hero-subtitle">Smarter Poultry Farming with FLOCKORA</p>
                <Button
                  appearance="primary"
                  className="overview-hero-cta"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/flocks')}
                >
                  Explore Your Farm
                </Button>
              </div>
              <div className="overview-hero-checklist" aria-label="Farm health indicators">
                <div className="hero-check-pill">
                  <CheckmarkCircleFilled className="hero-check-icon" />
                  <span>{healthyRatio >= 0.8 ? 'Healthy Flock' : 'Monitor Flock Health'}</span>
                </div>
                <div className="hero-check-pill">
                  <CheckmarkCircleFilled className="hero-check-icon" />
                  <span>{avgLayTarget >= 75 ? 'Good Production' : 'Production Ramp'}</span>
                </div>
                <div className="hero-check-pill">
                  <CheckmarkCircleFilled className="hero-check-icon" />
                  <span>{trustScore >= 60 ? 'Growing Business' : 'Building Trust Score'}</span>
                </div>
              </div>
            </div>

            <div className="overview-side-widgets">
              <Card className="overview-date-card">
                <span className="overview-date-icon">
                  <CalendarLtrRegular />
                </span>
                <span className="overview-date-text">Today, {formattedDate}</span>
              </Card>

              <Card
                className="overview-weather-card"
                onClick={() => navigate('/weather')}
                role="button"
                tabIndex={0}
                aria-label="Open weather forecast"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate('/weather');
                }}
              >
                <div className="overview-weather-body">
                  <WeatherIllustration kind={liveWeather?.icon ?? 'partly-cloudy'} />
                  <div className="overview-weather-info">
                    <div className="overview-weather-temp">{displayTemp}°C</div>
                    <div className="overview-weather-cond">{displayCondition}</div>
                    <div className="overview-weather-loc">
                      {displayWeatherLocation} · {liveWeather?.source === 'live-open-meteo' ? 'Live' : 'Cached'}
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </section>

          {/* 2. 4 KPI Stat Cards */}
          <section className="overview-kpi-grid" aria-label="Key farm statistics">
            <Card className="kpi-stat-card" onClick={() => navigate('/flocks')}>
              <KpiRoosterIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Total Birds</span>
                <strong className="kpi-stat-value">{totalBirds.toLocaleString()}</strong>
                <span className="kpi-stat-delta kpi-delta--green">↑ {state.flocks.length} flocks</span>
              </div>
            </Card>

            <Card className="kpi-stat-card" onClick={() => navigate('/eggs')}>
              <KpiEggIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Eggs Today</span>
                <strong className="kpi-stat-value">{todayEggs.toLocaleString()}</strong>
                <span className="kpi-stat-delta kpi-delta--amber">↑ {state.eggs.length} batches</span>
              </div>
            </Card>

            <Card className="kpi-stat-card" onClick={() => navigate('/predict')}>
              <KpiChartIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Production Rate</span>
                <strong className="kpi-stat-value">{avgLayTarget}%</strong>
                <span className="kpi-stat-delta kpi-delta--blue">↑ Target average</span>
              </div>
            </Card>

            <Card className="kpi-stat-card" onClick={() => navigate('/houses')}>
              <KpiBarnIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Active Houses</span>
                <strong className="kpi-stat-value">{activeHousesCount}</strong>
                <span className="kpi-stat-delta kpi-delta--muted">— {state.settings.farmName}</span>
              </div>
            </Card>
          </section>

          {/* 3. 4 Featured Ecosystem Portal Cards */}
          <section className="overview-portal-grid" aria-label="Core platform workspaces">
            <Card className="feature-portal-card feature-card--vision">
              <img src={assetUrl('images/card-camera.jpg')} alt="AI security camera" className="feature-portal-art" />
              <div className="feature-portal-copy">
                <h3>Computer Vision Centre</h3>
                <p>Monitor your flock &amp; eggs with AI precision.</p>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--blue"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/vision')}
                >
                  Open
                </Button>
              </div>
            </Card>

            <Card className="feature-portal-card feature-card--voice">
              <img src={assetUrl('images/card-mic.jpg')} alt="LocalVoice microphone" className="feature-portal-art" />
              <div className="feature-portal-copy">
                <h3>LocalVoice</h3>
                <p>Ask, learn and get help in your language.</p>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--green"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/localvoice')}
                >
                  Talk Now
                </Button>
              </div>
              <div className="feature-lang-stack" aria-label="Supported LocalVoice languages">
                {QUICK_LANGS.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    className={state.settings.language === lang.code ? 'feature-lang-pill feature-lang-pill--active' : 'feature-lang-pill'}
                    onClick={() => {
                      dispatch({ type: 'update-settings', settings: { language: lang.code } });
                      navigate('/localvoice');
                    }}
                    title={`Switch to ${LANGUAGE_METADATA[lang.code].label}`}
                  >
                    <UgandaFlagMini />
                    <span>{lang.label}</span>
                  </button>
                ))}
              </div>
            </Card>

            <Card className="feature-portal-card feature-card--herbal">
              <img src={assetUrl('images/card-herbs.jpg')} alt="Medicinal poultry herbs" className="feature-portal-art" />
              <div className="feature-portal-copy">
                <h3>FLOCKORA Herbal Network</h3>
                <p>Discover trusted herbal knowledge.</p>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--indigo"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/herbal')}
                >
                  Explore
                </Button>
              </div>
            </Card>

            <Card className="feature-portal-card feature-card--connect">
              <img src={assetUrl('images/card-connect.jpg')} alt="Value chain partnership" className="feature-portal-art" />
              <div className="feature-portal-copy">
                <h3>FLOCKORA Connect</h3>
                <p>Partner, share and grow together.</p>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--amber"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/partners')}
                >
                  Connect
                </Button>
              </div>
            </Card>
          </section>

          {/* 4. Bottom Analytics, Recent Activity & Quick Actions */}
          <section className="overview-bottom-grid" aria-label="Performance charts, activity feed, and quick actions">
            <Card className="bottom-panel-card">
              <div className="bottom-panel-head">
                <div className="bottom-panel-title">
                  <ChartMultipleRegular className="bottom-title-icon" />
                  <strong>Farm Performance</strong>
                </div>
                <Dropdown
                  size="small"
                  aria-label="Select date range"
                  className="range-dropdown"
                  value={range === '7d' ? 'Last 7 Days' : range === '14d' ? 'Last 14 Days' : 'Last 30 Days'}
                  selectedOptions={[range]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue === '7d' || d.optionValue === '14d' || d.optionValue === '30d') {
                      setRange(d.optionValue);
                    }
                  }}
                >
                  <Option value="7d" text="Last 7 Days">Last 7 Days</Option>
                  <Option value="14d" text="Last 14 Days">Last 14 Days</Option>
                  <Option value="30d" text="Last 30 Days">Last 30 Days</Option>
                </Dropdown>
              </div>
              <GroupedDualBarChart
                title="Farm Performance (Eggs vs Birds)"
                primaryLabel="Eggs"
                secondaryLabel="Birds Index"
                data={performanceSeries}
              />
            </Card>

            <Card className="bottom-panel-card">
              <div className="bottom-panel-head">
                <div className="bottom-panel-title">
                  <span className="activity-clock-dot" aria-hidden="true">◷</span>
                  <strong>Recent Activity</strong>
                </div>
                <button type="button" className="view-all-link" onClick={() => navigate('/sync')}>
                  View All →
                </button>
              </div>
              <div className="activity-feed-list">
                {activityItems.slice(0, 4).map((item) => (
                  <div key={item.id} className="activity-feed-row">
                    <span className={`activity-icon ${item.toneClass}`}>{item.icon}</span>
                    <div className="activity-feed-text">
                      <strong>{item.title}</strong>
                      <span>{item.time} · {item.subtitle}</span>
                    </div>
                    <Badge appearance="outline" size="small" color="subtle">Logged</Badge>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="bottom-panel-card">
              <div className="bottom-panel-head">
                <div className="bottom-panel-title">
                  <FlashRegular style={{ color: '#eab308' }} />
                  <strong>Quick Actions</strong>
                </div>
              </div>
              <div className="quick-actions-grid">
                <button type="button" className="quick-tile quick-tile--egg" onClick={() => navigate('/eggs?action=capture')}>
                  <span className="quick-tile-icon"><FoodEggRegular /></span>
                  <span>Record Eggs</span>
                </button>
                <button type="button" className="quick-tile quick-tile--vision" onClick={() => navigate('/vision?tab=flock')}>
                  <span className="quick-tile-icon"><CameraRegular /></span>
                  <span>Analyse Flock</span>
                </button>
                <button type="button" className="quick-tile quick-tile--voice" onClick={() => navigate('/localvoice')}>
                  <span className="quick-tile-icon"><LocalLanguageRegular /></span>
                  <span>Ask LocalVoice</span>
                </button>
                <button type="button" className="quick-tile quick-tile--herbs" onClick={() => navigate('/herbal')}>
                  <span className="quick-tile-icon"><LeafTwoRegular /></span>
                  <span>View Herbs</span>
                </button>
                <button type="button" className="quick-tile quick-tile--market" onClick={() => navigate('/market?tab=inputs')}>
                  <span className="quick-tile-icon"><ShoppingBagRegular /></span>
                  <span>Buy Inputs</span>
                </button>
                <button type="button" className="quick-tile quick-tile--reports" onClick={() => navigate('/predict')}>
                  <span className="quick-tile-icon"><BookOpenRegular /></span>
                  <span>View Reports</span>
                </button>
              </div>
            </Card>
          </section>
        </>
      ) : (
        /* Master Ecosystem Board View */
        <>
          <HeroPanel
            eyebrow="FLOCKORA MASTER CONTROL BOARD"
            title="FLOCKORA Master Control Board"
            description="Your complete poultry ecosystem at a glance — vision, multilingual knowledge, herbal research, partner integrations, offline sync, and role access."
            statusLabel={state.settings.offlineMode ? 'Offline Active' : 'System Online'}
            statusDetail={`Queue: ${queuedSync} waiting`}
          />

          <section className="overview-kpi-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }} aria-label="Ecosystem summary KPIs">
            <Card className="kpi-stat-card" onClick={() => navigate('/flocks')}>
              <KpiRoosterIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Total Birds</span>
                <strong className="kpi-stat-value">{totalBirds.toLocaleString()}</strong>
                <span className="kpi-stat-delta kpi-delta--green">↑ {state.flocks.length} flocks</span>
              </div>
            </Card>
            <Card className="kpi-stat-card" onClick={() => navigate('/eggs')}>
              <KpiEggIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Eggs Today</span>
                <strong className="kpi-stat-value">{todayEggs.toLocaleString()}</strong>
                <span className="kpi-stat-delta kpi-delta--amber">↑ {state.eggs.length} batches</span>
              </div>
            </Card>
            <Card className="kpi-stat-card" onClick={() => navigate('/houses')}>
              <KpiBarnIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Poultry Houses</span>
                <strong className="kpi-stat-value">{activeHousesCount}</strong>
                <span className="kpi-stat-delta kpi-delta--muted">Kawempe</span>
              </div>
            </Card>
            <Card className="kpi-stat-card" onClick={() => navigate(canManageAdmin ? '/admin' : '/auth')}>
              <KpiUsersIcon />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Stakeholder Accounts</span>
                <strong className="kpi-stat-value">{users.length}</strong>
                <span className="kpi-stat-delta kpi-delta--blue">15 roles</span>
              </div>
            </Card>
            <Card className="kpi-stat-card" onClick={() => navigate('/sync')}>
              <ArrowSyncRegular style={{ fontSize: 30, color: '#1b8c3f' }} />
              <div className="kpi-stat-meta">
                <span className="kpi-stat-label">Sync Status</span>
                <strong className="kpi-stat-value" style={{ fontSize: 18 }}>
                  {queuedSync === 0 ? 'Up to date' : `${queuedSync} queued`}
                </strong>
                <span className="kpi-stat-delta kpi-delta--green">IndexedDB</span>
              </div>
            </Card>
          </section>

          <section className="master-board-layout" aria-label="Ecosystem core modules and system health">
            <div className="module-showcase-grid">
              <ModuleShowcaseCard
                title="1. Computer Vision Centre"
                subtitle="Flock Vision & Egg Vision"
                badgeText="Active"
                tone="green"
                image="images/vision-detected.jpg"
                imageAlt="Poultry computer vision detection preview"
                icon={<CameraRegular />}
                stats={[
                  { label: 'CV Sessions', value: String(visionSessions.length) },
                  { label: 'Eggs Counted', value: todayEggs.toLocaleString() },
                ]}
                actionLabel="Open Vision Centre"
                onAction={() => navigate('/vision')}
              />

              <ModuleShowcaseCard
                title="2. LocalVoice"
                subtitle="Multilingual Poultry Assistant"
                badgeText="Active"
                tone="blue"
                image="images/voice-phone.jpg"
                imageAlt="LocalVoice multilingual mobile interface"
                icon={<LocalLanguageRegular />}
                stats={[
                  { label: 'Languages', value: '4' },
                  { label: 'Offline Packs', value: 'Saved Local' },
                ]}
                actionLabel="Open LocalVoice"
                onAction={() => navigate('/localvoice')}
              />

              <ModuleShowcaseCard
                title="3. Herbal Network"
                subtitle="Herbal Knowledge & Research"
                badgeText="Active"
                tone="purple"
                image="images/herbal-mortar.jpg"
                imageAlt="Ethnoveterinary herbal research mortar"
                icon={<LeafTwoRegular />}
                stats={[
                  { label: 'Herb Records', value: String(herbs.records.length) },
                  { label: 'Research Projects', value: String(herbs.researchProjects.length) },
                ]}
                actionLabel="Open Herbal Network"
                onAction={() => navigate('/herbal')}
              />

              <ModuleShowcaseCard
                title="4. FLOCKORA Connect"
                subtitle="Institutions & Partner Services"
                badgeText="Active"
                tone="orange"
                image="images/card-connect.jpg"
                imageAlt="Value chain institutional partners"
                icon={<BuildingRegular />}
                stats={[
                  { label: 'Partners', value: String(connect.organizations.length) },
                  { label: 'Consent Requests', value: String(connect.accessRequests.length) },
                ]}
                actionLabel="Open Connect"
                onAction={() => navigate('/partners')}
              />

              <ModuleShowcaseCard
                title="5. Platform Foundation"
                subtitle="Offline Storage & Synchronization"
                badgeText="Active"
                tone="slate"
                image="images/server-shield.jpg"
                imageAlt="Platform storage and sync foundation"
                icon={<ArrowSyncRegular />}
                stats={[
                  { label: 'Local Store', value: 'IndexedDB' },
                  { label: 'Sync Queue', value: String(queuedSync) },
                ]}
                actionLabel="View System Status"
                onAction={() => navigate('/sync')}
              />

              <ModuleShowcaseCard
                title="6. Role-Based Access Control"
                subtitle="Secure Access & Permissions"
                badgeText="Active"
                tone="emerald"
                image="images/server-shield.jpg"
                imageAlt="Role-based access control shield"
                icon={<ShieldCheckmarkRegular />}
                stats={[
                  { label: 'Roles', value: String(Object.keys(ROLE_DEFINITIONS).length) },
                  { label: 'Active Users', value: String(users.filter((u) => u.status === 'active').length) },
                ]}
                actionLabel="Manage Access"
                onAction={() => navigate(canManageAdmin ? '/admin' : '/auth')}
              />
            </div>

            <div className="master-right-rail">
              <Card className="bottom-panel-card">
                <div className="bottom-panel-head">
                  <div className="bottom-panel-title">
                    <span className="activity-clock-dot" aria-hidden="true">◷</span>
                    <strong>Recent Activity</strong>
                  </div>
                  <button type="button" className="view-all-link" onClick={() => navigate('/sync')}>
                    View All →
                  </button>
                </div>
                <div className="activity-feed-list">
                  {activityItems.map((item) => (
                    <div key={item.id} className="activity-feed-row">
                      <span className={`activity-icon ${item.toneClass}`}>{item.icon}</span>
                      <div className="activity-feed-text">
                        <strong>{item.title}</strong>
                        <span>{item.time} · {item.subtitle}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <SystemHealthPanel
                items={[
                  { label: 'Frontend PWA', status: 'Healthy', healthy: true },
                  { label: 'Weather API', status: liveWeather?.source === 'live-open-meteo' ? 'Live' : 'Cached', healthy: true },
                  { label: 'Browser Vision', status: 'Ready', healthy: true },
                  { label: 'Offline Store', status: 'IndexedDB', healthy: true },
                ]}
              />
            </div>
          </section>
        </>
      )}

      {/* 5. Poultry Value Chain Strip shown across bottom */}
      <ValueChainStrip />
    </div>
  );
}
