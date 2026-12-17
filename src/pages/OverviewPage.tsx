import { Badge, Button, Card, Dropdown, Option } from '@fluentui/react-components';
import {
  ArrowRightRegular,
  BookOpenRegular,
  CalendarLtrRegular,
  CameraRegular,
  ChartMultipleRegular,
  CheckmarkCircleFilled,
  FlashRegular,
  FoodEggRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  ShoppingBagRegular,
  VideoClipRegular,
  WalletRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { CountryCode, Language } from '../api/types';
import { fetchLiveWeather, readCachedWeather, type LiveWeatherSnapshot, type WeatherIconKind } from '../api/weatherClient';
import { ValueChainStrip } from '../components/PagePrimitives';
import { GroupedDualBarChart, type DualBarPoint } from '../components/VisualCharts';
import { computeEcosystemAutomation } from '../ecosystem/automationEngine';
import { calculateFccWalletSummary, calculateTrustScore } from '../finance/agriCredit';
import { LANGUAGE_METADATA, getLanguagesForCountry } from '../i18n/translations';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { MasterDashboardContent } from './MasterDashboardPage';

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

function UgandaFlagMini() {
  return (
    <span className="ug-flag-mini" aria-hidden="true">
      <span style={{ background: '#111827' }} />
      <span style={{ background: '#facc15' }} />
      <span style={{ background: '#dc2626' }} />
    </span>
  );
}

export function OverviewPage() {
  const { state, dispatch } = useFarm();
  const { actor } = useAuth();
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
  const automation = useMemo(() => computeEcosystemAutomation(state), [state]);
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
                <div className="overview-hero-actions">
                  <Button
                    appearance="primary"
                    className="overview-hero-cta"
                    icon={<ArrowRightRegular />}
                    iconPosition="after"
                    onClick={() => navigate('/farms')}
                  >
                    Explore Your Farm
                  </Button>
                  <Button
                    appearance="secondary"
                    className="overview-fcc-btn"
                    icon={<WalletRegular />}
                    onClick={() => navigate('/credit-coin')}
                  >
                    Flockora Credit Coin (FCC)
                  </Button>
                </div>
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

          {/* 3. Five Well-Integrated FLOCKORA Models & Continuous Automation */}
          <section aria-label="Five integrated FLOCKORA modules">
            <div className="automation-loop-banner" style={{ marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <Badge appearance="filled" color="success">CONTINUOUS AUTOMATION ACTIVE</Badge>
                <span style={{ fontSize: 13, color: '#14532d', fontWeight: 600 }}>
                  Farm Monitoring ({automation.module1Production.totalBirds.toLocaleString()} birds) →
                  Disease &amp; Community ({automation.module2DiseaseAndCommunity.nearbyFarmsWithin10Km.length} nearby farms) →
                  Herbs ({automation.module3HerbalAndLanguage.approvedHerbsCount} approved) →
                  FCC ({automation.module4CreditCoin.trustScore}/100) →
                  Manure &amp; Biogas ({automation.module5CircularEconomy.estimatedDailyManureKg} kg/day)
                </span>
              </div>
              <Badge appearance="tint" color="informative">{automation.refreshedAtLabel}</Badge>
            </div>

            <div className="overview-five-models-grid" aria-label="Core platform workspaces">
              <Card className="feature-portal-card feature-card--vision" style={{ borderTop: '3px solid #2563eb' }}>
                <div className="feature-card-top">
                  <img src={assetUrl('images/card-camera.jpg')} alt="Smart production cameras" className="feature-portal-art" />
                  <div className="feature-portal-copy">
                    <Badge appearance="tint" color="informative" size="small" style={{ width: 'fit-content' }}>1. SMART PRODUCTION</Badge>
                    <h3>Production &amp; Vision</h3>
                    <p>{automation.module1Production.totalBirds.toLocaleString()} birds · {automation.module1Production.totalEggs.toLocaleString()} eggs · {automation.module1Production.cvSessionsCount} CV scans</p>
                  </div>
                </div>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--blue"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/smart-production')}
                >
                  Open
                </Button>
              </Card>

              <Card className="feature-portal-card feature-card--voice" style={{ borderTop: '3px solid #16a34a' }}>
                <div className="feature-card-top">
                  <img src={assetUrl('images/server-shield.jpg')} alt="Disease surveillance shield" className="feature-portal-art" />
                  <div className="feature-portal-copy">
                    <Badge appearance="tint" color="success" size="small" style={{ width: 'fit-content' }}>2. DISEASE &amp; COMMUNITY</Badge>
                    <h3>Disease Intelligence</h3>
                    <p>{automation.module2DiseaseAndCommunity.anomalySignal} · {automation.module2DiseaseAndCommunity.nearbyFarmsWithin10Km.length} nearby farms protected</p>
                  </div>
                </div>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--green"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/disease-intelligence')}
                >
                  Inspect
                </Button>
              </Card>

              <Card className="feature-portal-card feature-card--herbal" style={{ borderTop: '3px solid #7c3aed' }}>
                <div className="feature-card-top">
                  <img src={assetUrl('images/card-herbs.jpg')} alt="Medicinal poultry herbs" className="feature-portal-art" />
                  <div className="feature-portal-copy">
                    <Badge appearance="tint" color="important" size="small" style={{ width: 'fit-content' }}>3. HERBAL KNOWLEDGE</Badge>
                    <h3>Herbal &amp; LocalVoice</h3>
                    <p>{automation.module3HerbalAndLanguage.approvedHerbsCount} vetted herbs · Multilingual voice &amp; safety guides</p>
                  </div>
                </div>
                <div className="feature-lang-stack" aria-label="Supported LocalVoice languages">
                  {getLanguagesForCountry((state.settings.country ?? 'UG') as CountryCode).slice(0, 4).map((langCode: Language) => (
                    <button
                      key={langCode}
                      type="button"
                      className={state.settings.language === langCode ? 'feature-lang-pill feature-lang-pill--active' : 'feature-lang-pill'}
                      onClick={() => {
                        dispatch({ type: 'update-settings', settings: { language: langCode } });
                        navigate('/localvoice');
                      }}
                      title={`Switch to ${LANGUAGE_METADATA[langCode].label}`}
                    >
                      <UgandaFlagMini />
                      <span>{LANGUAGE_METADATA[langCode].label}</span>
                    </button>
                  ))}
                </div>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--indigo"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/localvoice')}
                >
                  Talk Now
                </Button>
              </Card>

              <Card className="feature-portal-card feature-card--connect" style={{ borderTop: '3px solid #d97706' }}>
                <div className="feature-card-top">
                  <img src={assetUrl('images/card-connect.jpg')} alt="Flockora Credit Coin lenders" className="feature-portal-art" />
                  <div className="feature-portal-copy">
                    <Badge appearance="tint" color="warning" size="small" style={{ width: 'fit-content' }}>4. CREDIT COIN</Badge>
                    <h3>Flockora Credit Coin</h3>
                    <p>Trust {automation.module4CreditCoin.trustScore}/100 · Est. {automation.module4CreditCoin.estimatedLimitFcc.toLocaleString()} FCC</p>
                  </div>
                </div>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--amber"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/credit-coin')}
                >
                  Wallet
                </Button>
              </Card>

              <Card className="feature-portal-card feature-card--circular">
                <div className="feature-card-top">
                  <img src={assetUrl('images/herbal-mortar.jpg')} alt="Circular biogas and organic compost" className="feature-portal-art" />
                  <div className="feature-portal-copy">
                    <Badge appearance="tint" color="success" size="small" style={{ width: 'fit-content' }}>5. CIRCULAR ECONOMY</Badge>
                    <h3>Waste-to-Wealth</h3>
                    <p>{automation.module5CircularEconomy.estimatedDailyManureKg} kg/day manure · {automation.module5CircularEconomy.estimatedBiogasM3Day} m³/day biogas</p>
                  </div>
                </div>
                <Button
                  appearance="primary"
                  size="small"
                  className="feature-btn feature-btn--green"
                  icon={<ArrowRightRegular />}
                  iconPosition="after"
                  onClick={() => navigate('/circular-economy')}
                >
                  Open
                </Button>
              </Card>
            </div>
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
                <button type="button" className="quick-tile quick-tile--fcc" onClick={() => navigate('/credit-coin')}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <span className="quick-tile-icon"><WalletRegular /></span>
                    <span>Flockora Credit Coin (FCC)</span>
                  </span>
                  <span className="quick-tile-fcc-amt">
                    {calculateFccWalletSummary(state).remainingCreditFcc.toLocaleString()} FCC →
                  </span>
                </button>
                <button type="button" className="quick-tile quick-tile--herbs" onClick={() => navigate('/circular-economy')}>
                  <span className="quick-tile-icon"><LeafTwoRegular /></span>
                  <span>Circular Biogas &amp; Compost</span>
                </button>
              </div>
            </Card>
          </section>
        </>
      ) : (
        /* Role-Based FLOCKORA Master Dashboard View */
        <MasterDashboardContent embedded />
      )}

      {/* 5. Poultry Value Chain Strip shown across bottom */}
      <ValueChainStrip />
    </div>
  );
}
