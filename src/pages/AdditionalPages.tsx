import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Badge, Button, Card, Input, Select, Text } from '@fluentui/react-components';
import {
  AddRegular,
  ArrowClockwiseRegular,
  BookmarkRegular,
  CheckmarkRegular,
  CloudRegular,
  DocumentArrowDownRegular,
  DeviceEqRegular,
  CameraRegular,
  FoodEggRegular,
  HeartPulseRegular,
  LocationRegular,
  WalletRegular,
  WrenchScrewdriverRegular,
} from '@fluentui/react-icons';
import type {
  FarmExtensionState,
  FarmLocation,
  FinanceEntry,
  HousingRecord,
  KnowledgeArticle,
  LocalUser,
  DeviceCapability,
  DeviceConnection,
  SensorDevice,
} from '../api/types';
import { makeAudit, makeRecordId } from '../utils/records';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import { SEED_AGRI_CREDIT, calculateTrustScore, mintBiologicalCollateralCertificate } from '../finance/agriCredit';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { fetchLiveWeather, readCachedWeather, type LiveWeatherSnapshot } from '../api/weatherClient';
import { HeroPanel, ValueChainStrip, type ShowcaseTone } from '../components/PagePrimitives';
import { BarChartVisual, ClimateBar, RadialGauge, TrendAreaChart } from '../components/VisualCharts';
import { useFarm } from '../state/FarmProvider';

function useExtension() {
  const { state, dispatch } = useFarm();
  const update = (mutate: (current: FarmExtensionState) => FarmExtensionState, action?: string, detail?: string) => {
    dispatch({
      type: 'update-extension',
      extension: mutate(state.extension),
      ...(action ? { audit: makeAudit(action, detail ?? 'Local-only record') } : {}),
    });
  };
  return { state, extension: state.extension, update };
}

function PageFrame({
  eyebrow = 'Farm workspace',
  title,
  description,
  statusLabel = 'Active Module',
  statusDetail = 'Offline-ready workspace',
  children,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  statusLabel?: string;
  statusDetail?: string;
  children: ReactNode;
}) {
  return (
    <div className="page-stack">
      <HeroPanel
        eyebrow={eyebrow}
        title={title}
        description={description}
        statusLabel={statusLabel}
        statusDetail={statusDetail}
      />
      {children}
    </div>
  );
}

const PANEL_TONE_CYCLE: Array<Extract<ShowcaseTone, 'green' | 'blue' | 'purple' | 'orange' | 'slate'>> = [
  'green',
  'blue',
  'purple',
  'orange',
  'slate',
];

function toneForTitle(title: string): Extract<ShowcaseTone, 'green' | 'blue' | 'purple' | 'orange' | 'slate'> {
  let sum = 0;
  for (let i = 0; i < title.length; i += 1) sum += title.charCodeAt(i);
  return PANEL_TONE_CYCLE[sum % PANEL_TONE_CYCLE.length]!;
}

function Panel({
  title,
  tone,
  children,
  className = '',
}: {
  title: string;
  tone?: Extract<ShowcaseTone, 'green' | 'blue' | 'purple' | 'orange' | 'slate'>;
  children: ReactNode;
  className?: string;
}) {
  const resolvedTone = tone ?? toneForTitle(title);
  return (
    <Card className={`content-card expanded-panel ${className}`}>
      <div className={`panel-color-bar panel-color-bar--${resolvedTone}`}>
        <span>{title}</span>
        <Badge appearance="filled" color="success">Active</Badge>
      </div>
      {children}
    </Card>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <Card className="kpi-stat-card">
      <div className="kpi-stat-meta">
        <span className="kpi-stat-label">{label}</span>
        <strong className="kpi-stat-value">{value}</strong>
        {note ? <span className="kpi-stat-delta kpi-delta--muted">{note}</span> : null}
      </div>
    </Card>
  );
}

function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warning' }) {
  return <div className={`expanded-notice expanded-notice--${tone}`}>{children}</div>;
}

function EmptyNote({ children }: { children: ReactNode }) {
  return <Text className="muted-copy">{children}</Text>;
}

export function HousesPage() {
  const { state, extension, update } = useExtension();
  const [name, setName] = useState('');
  const [capacity, setCapacity] = useState('300');
  const [flockId, setFlockId] = useState(state.flocks[0]?.id ?? '');
  const [houseType, setHouseType] = useState('Deep litter');
  const addHouse = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const newHouse: HousingRecord = {
      id: makeRecordId('house'),
      name: name.trim(),
      type: houseType,
      capacity: Number(capacity),
      flockId,
      temperature: 25,
      humidity: 60,
      maintenanceDue: 'Not scheduled',
      maintenanceStatus: 'Scheduled',
    };
    update((current) => ({ ...current, houses: [...current.houses, newHouse] }), 'Poultry house added', newHouse.name);
    setName('');
    setCapacity('300');
  };
  const updateHouse = (id: string, patch: Partial<HousingRecord>, audit?: string) => {
    update((current) => ({ ...current, houses: current.houses.map((house) => house.id === id ? { ...house, ...patch } : house) }), audit, id);
  };
  const capacityTotal = extension.houses.reduce((sum, house) => sum + house.capacity, 0);
  const birds = extension.houses.reduce((sum, house) => sum + (state.flocks.find((flock) => flock.id === house.flockId)?.birds ?? 0), 0);

  return (
    <PageFrame title="Poultry houses & pens" description="Manage housing capacity, flock assignment, environmental notes, and maintenance actions.">
      <div className="metric-grid">
        <Metric label="Houses / pens" value={String(extension.houses.length)} />
        <Metric label="Recorded capacity" value={`${capacityTotal} birds`} />
        <Metric label="Assigned birds" value={String(birds)} note="Based on locally stored flock assignments" />
        <Metric label="Maintenance follow-up" value={String(extension.houses.filter((house) => house.maintenanceStatus === 'Needs attention').length)} />
      </div>
      <Panel title="Visual Coop Climate & Occupancy">
        <div className="climate-cards-grid">
          {extension.houses.map((house) => {
            const flockBirds = state.flocks.find((f) => f.id === house.flockId)?.birds ?? 0;
            return (
              <Card key={house.id} className="content-card">
                <div className="row-title"><strong>{house.name}</strong><Badge color={house.maintenanceStatus === 'Needs attention' ? 'warning' : 'success'}>{house.maintenanceStatus}</Badge></div>
                <ClimateBar label="Occupancy" value={flockBirds} max={Math.max(house.capacity, 1)} unit={` / ${house.capacity}`} warnAbove={house.capacity * 0.95} />
                <ClimateBar label="Temperature" value={house.temperature} max={40} unit="°C" warnAbove={28} />
                <ClimateBar label="Humidity" value={house.humidity} max={100} unit="% RH" warnAbove={70} />
              </Card>
            );
          })}
        </div>
      </Panel>
      <Panel title="Housing inventory">
        <div className="expanded-table-wrap">
          <table className="expanded-table">
            <thead><tr><th>House / pen</th><th>Type & flock</th><th>Capacity</th><th>Local environment notes</th><th>Maintenance</th></tr></thead>
            <tbody>{extension.houses.map((house) => (
              <tr key={house.id}>
                <td><strong>{house.name}</strong><small>{house.id}</small></td>
                <td>{house.type}<small>{house.flockId || 'No flock assigned'}</small></td>
                <td><Input type="number" min={1} aria-label={`${house.name} capacity`} value={String(house.capacity)} onChange={(_, data) => updateHouse(house.id, { capacity: Math.max(1, Number(data.value) || 1) })} /></td>
                <td className="inline-fields">
                  <label>°C <Input type="number" aria-label={`${house.name} temperature`} value={String(house.temperature)} onChange={(_, data) => updateHouse(house.id, { temperature: Number(data.value) || 0 })} /></label>
                  <label>% RH <Input type="number" min={0} max={100} aria-label={`${house.name} humidity`} value={String(house.humidity)} onChange={(_, data) => updateHouse(house.id, { humidity: Math.min(100, Math.max(0, Number(data.value) || 0)) })} /></label>
                </td>
                <td><Badge color={house.maintenanceStatus === 'Needs attention' ? 'warning' : 'success'}>{house.maintenanceStatus}</Badge><small>Due {house.maintenanceDue}</small><Button size="small" appearance="subtle" onClick={() => updateHouse(house.id, { maintenanceStatus: house.maintenanceStatus === 'Completed' ? 'Scheduled' : 'Completed' }, 'Housing maintenance updated')}>{house.maintenanceStatus === 'Completed' ? 'Reopen' : 'Mark complete'}</Button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </Panel>
      <Panel title="Add a house or pen">
        <form className="expanded-form" onSubmit={addHouse}>
          <label>House or pen name<Input required maxLength={40} value={name} onChange={(_, data) => setName(data.value)} placeholder="e.g. Brooder pen" /></label>
          <label>Housing type<Select value={houseType} onChange={(_, data) => setHouseType(data.value)}><option>Deep litter</option><option>Cage-free layer</option><option>Brooder pen</option><option>Free range shelter</option></Select></label>
          <label>Capacity<Input required type="number" min={1} max={100000} value={capacity} onChange={(_, data) => setCapacity(data.value)} /></label>
          <label>Assigned flock<Select value={flockId} onChange={(_, data) => setFlockId(data.value)}>{resolveActiveFarmContext(state).farmFlocks.map((flock) => <option key={flock.id} value={flock.id}>{flock.id} · {flock.breed}</option>)}</Select></label>
          <Button type="submit" appearance="primary" icon={<AddRegular />}>Add housing record</Button>
        </form>
      </Panel>
      <Notice>Environment values are locally entered sample notes, not live sensor readings or veterinary guidance.</Notice>
    </PageFrame>
  );
}

export function AlertsPage() {
  const { extension, update } = useExtension();
  const updateStatus = (id: string, status: 'Acknowledged' | 'Snoozed' | 'Resolved') => {
    update((current) => ({ ...current, alerts: current.alerts.map((alert) => alert.id === id ? { ...alert, status } : alert) }), `Alert ${status.toLowerCase()}`, id);
  };
  const openCount = extension.alerts.filter((alert) => alert.status === 'Open').length;
  return (
    <PageFrame eyebrow="Monitoring" title="Alerts & follow-up" description="Actionable local reminders for operations, environment observations, and record review.">
      <div className="metric-grid"><Metric label="Open" value={String(openCount)} /><Metric label="Acknowledged" value={String(extension.alerts.filter((alert) => alert.status === 'Acknowledged').length)} /><Metric label="Snoozed" value={String(extension.alerts.filter((alert) => alert.status === 'Snoozed').length)} /><Metric label="Resolved" value={String(extension.alerts.filter((alert) => alert.status === 'Resolved').length)} /></div>
      <Panel title="Alert queue">
        <div className="expanded-list">{extension.alerts.map((alert) => (
          <article className="expanded-list-item" key={alert.id}>
            <div className="expanded-list-item__body"><div className="row-title"><strong>{alert.title}</strong><Badge color={alert.severity === 'High' ? 'danger' : alert.severity === 'Medium' ? 'warning' : 'informative'}>{alert.severity}</Badge><Badge appearance="outline">{alert.status}</Badge></div><Text>{alert.detail}</Text><small>{alert.category} · local record</small></div>
            <div className="row-actions">
              {alert.status !== 'Acknowledged' && alert.status !== 'Resolved' ? <Button size="small" appearance="secondary" onClick={() => updateStatus(alert.id, 'Acknowledged')}>Acknowledge</Button> : null}
              {alert.status !== 'Snoozed' && alert.status !== 'Resolved' ? <Button size="small" appearance="secondary" onClick={() => updateStatus(alert.id, 'Snoozed')}>Snooze</Button> : null}
              {alert.status !== 'Resolved' ? <Button size="small" appearance="primary" onClick={() => updateStatus(alert.id, 'Resolved')}>Resolve</Button> : null}
            </div>
          </article>
        ))}</div>
      </Panel>
      <Notice tone="warning"><HeartPulseRegular /> Health-related alerts are non-diagnostic prompts only. Verify observations and seek qualified local veterinary advice; this app does not diagnose disease.</Notice>
    </PageFrame>
  );
}

export function FarmGeoPage() {
  const { extension, update } = useExtension();
  const [selectedId, setSelectedId] = useState(extension.locations[0]?.id ?? '');
  const selected = extension.locations.find((location) => location.id === selectedId);
  const [latitude, setLatitude] = useState(String(selected?.latitude ?? ''));
  const [longitude, setLongitude] = useState(String(selected?.longitude ?? ''));
  const [radius, setRadius] = useState(String(selected?.radius ?? ''));
  const [notes, setNotes] = useState(selected?.notes ?? '');
  const chooseLocation = (id: string) => {
    setSelectedId(id);
    const record = extension.locations.find((location) => location.id === id);
    if (record) {
      setLatitude(String(record.latitude));
      setLongitude(String(record.longitude));
      setRadius(String(record.radius));
      setNotes(record.notes);
    }
  };
  const save = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const patch: FarmLocation = { ...selected, latitude: Number(latitude), longitude: Number(longitude), radius: Number(radius), notes: notes.trim() };
    update((current) => ({ ...current, locations: current.locations.map((location) => location.id === selected.id ? patch : location) }), 'Farm geo record updated', selected.name);
  };
  return (
    <PageFrame eyebrow="Farm operations" title="Farm geo & house locations" description="Edit synthetic planning coordinates and geofence radius records stored on this device.">
      <Notice><LocationRegular /> Schematic only: these are synthetic coordinates for planning. No GPS, maps, geolocation permission, or device tracking is connected.</Notice>
      <Panel title="Farm layout · schematic">
        <div className="farm-map" role="img" aria-label="Schematic farm locations">
          <div className="farm-map__grid" />
          {extension.locations.map((location, index) => (
            <button type="button" className={`map-pin ${location.id === selectedId ? 'map-pin--selected' : ''}`} key={location.id} style={{ left: `${24 + (index * 27) % 58}%`, top: `${25 + (index * 31) % 48}%` }} onClick={() => chooseLocation(location.id)}>
              <span>{location.type === 'Farm' ? '●' : '■'}</span>{location.name}
            </button>
          ))}
          <small className="farm-map__caption">Kawempe Farm · synthetic schematic, not to scale</small>
        </div>
      </Panel>
      {selected ? <Panel title={`Edit ${selected.name} location`}>
        <form className="expanded-form" onSubmit={save}>
          <label>Location<Select value={selectedId} onChange={(_, data) => chooseLocation(data.value)}>{extension.locations.map((location) => <option key={location.id} value={location.id}>{location.name} · {location.type}</option>)}</Select></label>
          <label>Latitude<Input required type="number" min={-90} max={90} step="0.0001" value={latitude} onChange={(_, data) => setLatitude(data.value)} /></label>
          <label>Longitude<Input required type="number" min={-180} max={180} step="0.0001" value={longitude} onChange={(_, data) => setLongitude(data.value)} /></label>
          <label>Geofence radius (m)<Input required type="number" min={1} max={10000} value={radius} onChange={(_, data) => setRadius(data.value)} /></label>
          <label className="expanded-form__wide">Notes<Input maxLength={120} value={notes} onChange={(_, data) => setNotes(data.value)} /></label>
          <Button type="submit" appearance="primary">Save local location</Button>
        </form>
      </Panel> : null}
    </PageFrame>
  );
}

export function WeatherPage() {
  const { state, extension, update } = useExtension();
  const [live, setLive] = useState<LiveWeatherSnapshot | null>(() => readCachedWeather());
  const [loading, setLoading] = useState(false);

  const loadForecast = async (recordReview = false) => {
    setLoading(true);
    const farmLoc = extension.locations[0];
    const snapshot = await fetchLiveWeather(
      farmLoc?.latitude ?? 0.3476,
      farmLoc?.longitude ?? 32.5825,
      state.settings.farmName.includes('Kampala') ? 'Kampala' : 'Kampala · Farm',
    );
    setLoading(false);
    if (snapshot) {
      setLive(snapshot);
      if (recordReview) {
        update((current) => ({
          ...current,
          weatherReviews: current.weatherReviews + 1,
          weather: snapshot.daily.slice(0, 5).map((d, idx) => ({
            id: `weather-${idx}`,
            day: d.day,
            temperature: d.temperature,
            rainfall: d.rainfall,
            humidity: d.humidity,
            wind: d.wind,
          })),
        }), 'Live Open-Meteo weather synced', `${snapshot.temperatureC}°C · ${snapshot.condition}`);
      }
    }
  };

  useEffect(() => {
    void loadForecast(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const days = live?.daily.length
    ? live.daily.map((d, idx) => ({ id: `live-${idx}`, ...d }))
    : extension.weather.map((w) => ({ ...w, condition: 'Cached baseline' }));
  const currentTemp = live?.temperatureC ?? days[0]?.temperature ?? 24;
  const currentHumidity = live?.humidity ?? days[0]?.humidity ?? 68;

  return (
    <PageFrame eyebrow="Monitoring" title="Weather & Coop Climate Outlook" description="Live Open-Meteo meteorological forecast matched to your farm coordinates, with offline cache fallback.">
      <div className="metric-grid">
        <Metric label="Farm location" value={live?.locationName ?? 'Kampala'} note={live ? `${live.latitude.toFixed(3)}, ${live.longitude.toFixed(3)}` : 'Configured farm zone'} />
        <Metric label="Temperature" value={`${currentTemp}°C`} note={live?.condition ?? 'Offline cached'} />
        <Metric label="Humidity" value={`${currentHumidity}%`} note={live?.source === 'live-open-meteo' ? `Live · ${live.updatedAt}` : 'Offline cache'} />
        <Metric label="Forecast reviews" value={String(extension.weatherReviews)} />
      </div>
      <Panel title={live?.source === 'live-open-meteo' ? 'Live 5-Day Forecast (Open-Meteo)' : 'Cached Weather Outlook'}>
        <TrendAreaChart
          title="Temperature forecast"
          unit="°C"
          points={days.map((w) => ({ label: w.day, value: w.temperature }))}
        />
        <div className="weather-grid">{days.map((reading) => <Card className="weather-day" key={reading.id}><CloudRegular /><strong>{reading.day}</strong><span className="weather-temperature">{reading.temperature}°C</span><span>{reading.rainfall} mm rain</span><span>{reading.humidity}% humidity</span><span>{reading.wind} km/h wind</span></Card>)}</div>
        <Button appearance="primary" icon={<ArrowClockwiseRegular />} disabled={loading} onClick={() => void loadForecast(true)}>
          {loading ? 'Syncing live weather…' : 'Sync live weather'}
        </Button>
      </Panel>
    </PageFrame>
  );
}

export function ReportsPage() {
  const { state, extension, update } = useExtension();
  const [period, setPeriod] = useState('7 days');
  const [reportType, setReportType] = useState('Farm operations');
  const rowsForReport = () => {
    if (reportType === 'Egg production') {
      return [
        { metric: 'Recorded egg batches', value: String(state.eggs.length) },
        { metric: 'Recorded eggs', value: String(state.eggs.reduce((sum, batch) => sum + batch.count, 0)) },
        { metric: 'Batches needing review', value: String(state.eggs.filter((batch) => batch.status === 'Needs review').length) },
        { metric: 'Reporting period', value: period },
      ];
    }
    return [
      { metric: 'Flocks', value: String(state.flocks.length) },
      { metric: 'Birds in local flock records', value: String(state.flocks.reduce((sum, flock) => sum + flock.birds, 0)) },
      { metric: 'Houses / pens', value: String(extension.houses.length) },
      { metric: 'Open reminders', value: String(extension.alerts.filter((alert) => alert.status === 'Open').length) },
      { metric: 'Reporting period', value: period },
    ];
  };
  const generate = () => {
    const report = { id: makeRecordId('report'), title: reportType, type: reportType, period, generatedAt: new Date().toLocaleString(), rows: rowsForReport() };
    update((current) => ({ ...current, reports: [report, ...current.reports] }), 'Local report generated', `${reportType} · ${period}`);
  };
  const exportCsv = (report: (typeof extension.reports)[number]) => {
    const escape = (value: string) => `"${value.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
    const csv = ['Metric,Value', ...report.rows.map((row) => `${escape(row.metric)},${escape(row.value)}`)].join('\r\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `${report.type.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${report.period.replace(/\s+/g, '-')}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  };
  return (
    <PageFrame eyebrow="Farm records" title="Reports" description="Generate a summary from locally stored flock, egg, housing, and alert records.">
      <Panel title="Build a report">
        <div className="expanded-form">
          <label>Report type<Select value={reportType} onChange={(_, data) => setReportType(data.value)}><option>Farm operations</option><option>Egg production</option></Select></label>
          <label>Period<Select value={period} onChange={(_, data) => setPeriod(data.value)}><option>7 days</option><option>30 days</option><option>90 days</option></Select></label>
          <Button appearance="primary" onClick={generate}>Generate from local records</Button>
        </div>
      </Panel>
      <Panel title="Generated reports">
        {extension.reports.length ? <div className="expanded-list">{extension.reports.map((report) => <article className="expanded-list-item" key={report.id}><div className="expanded-list-item__body"><strong>{report.title} · {report.period}</strong><small>Created {report.generatedAt}</small><ul className="report-metrics">{report.rows.map((row) => <li key={row.metric}>{row.metric}: <strong>{row.value}</strong></li>)}</ul></div><Button appearance="secondary" icon={<DocumentArrowDownRegular />} onClick={() => exportCsv(report)}>Export CSV</Button></article>)}</div> : <EmptyNote>Generate a report to create a saved local summary.</EmptyNote>}
      </Panel>
      <Notice>Reports use records available on this device at generation time. Period selection labels the report; historical completeness depends on your local records.</Notice>
    </PageFrame>
  );
}

export function AnalyticsPage() {
  const { state } = useExtension();
  const [windowDays, setWindowDays] = useState(7);
  const recentBatches = state.eggs.filter((batch) => {
    const ageDays = batch.collectedAt.toLowerCase().includes('today')
      ? 0
      : batch.collectedAt.toLowerCase().includes('yesterday') ? 1 : Number.POSITIVE_INFINITY;
    return ageDays < windowDays;
  });
  const eggTotal = recentBatches.reduce((sum, batch) => sum + batch.count, 0);
  const flockTotal = state.flocks.reduce((sum, flock) => sum + flock.birds, 0);
  const averageQuality = recentBatches.length
    ? Math.round(recentBatches.reduce((sum, batch) => sum + batch.qualityPercent, 0) / recentBatches.length)
    : 0;
  const max = Math.max(...recentBatches.map((batch) => batch.count), 1);
  return (
    <PageFrame eyebrow="Monitoring" title="Analytics" description="Explore locally recorded flock and egg indicators through a selectable time window.">
      <div className="expanded-form analytics-filter"><label>Time window<Select value={String(windowDays)} onChange={(_, data) => setWindowDays(Number(data.value))}><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></Select></label></div>
      <div className="metric-grid"><Metric label="Birds in flock records" value={String(flockTotal)} /><Metric label="Eggs in selected window" value={String(eggTotal)} /><Metric label="Batches in selected window" value={String(recentBatches.length)} /><Metric label="Average batch quality" value={`${averageQuality}%`} note="Mean of local batch records" /></div>
      <Panel title={`Recorded egg batches · last ${windowDays} days`}>
        {recentBatches.length ? <div className="analytics-chart" role="img" aria-label={`Recorded local egg batch counts in the last ${windowDays} days`}>
          {recentBatches.map((batch) => <div className="analytics-bar-group" key={batch.id}><span>{batch.count}</span><div className="analytics-bar-track"><div className="analytics-bar" style={{ height: `${Math.max(8, (batch.count / max) * 100)}%` }} /></div><small>{batch.id.slice(-5)}</small></div>)}
        </div> : <EmptyNote>No egg batches with a relative date label are available in this local window.</EmptyNote>}
      </Panel>
      <Notice>Chart bars reflect recorded local batch counts (labels use each batch reference). The date window can only filter records with relative Today/Yesterday labels; no missing history is inferred.</Notice>
    </PageFrame>
  );
}

const MARKET_INPUT_LISTINGS = [
  { id: 'input-feed-1', supplier: 'AgriFeed Uganda', category: 'feed_input' as const, title: 'Layer Concentrate Mash (50 kg)', unitPrice: 128000 },
  { id: 'input-feed-2', supplier: 'AgriFeed Uganda', category: 'feed_input' as const, title: 'Kuroiler Starter Crumbles (50 kg)', unitPrice: 142000 },
  { id: 'input-chick-1', supplier: 'Victoria Hatcheries Ltd', category: 'day_old_chicks' as const, title: 'Vaccinated Day-Old Kuroiler Chicks (Box of 50)', unitPrice: 175000 },
];

export function MarketPage() {
  const { state, dispatch } = useFarm();
  const { extension, update } = useExtension();
  const [selectedVoucherId, setSelectedVoucherId] = useState('');
  const [voucherMsg, setVoucherMsg] = useState('');
  const inquire = (id: string) => update((current) => ({ ...current, buyers: current.buyers.map((buyer) => buyer.id === id ? { ...buyer, inquiries: buyer.inquiries + 1 } : buyer) }), 'Buyer inquiry simulated', id);
  const herbalProducts = (extension.herbalNetwork ?? SEED_HERBAL_NETWORK).products.filter((p) => p.approvedForListing);
  const credit = extension.agriCredit ?? SEED_AGRI_CREDIT;
  const activeVouchers = credit.vouchers.filter((v) => v.status === 'Active' && v.remainingAmountUgx > 0);
  const chosenVoucher = activeVouchers.find((v) => v.id === selectedVoucherId) ?? activeVouchers[0];

  const redeemVoucher = (listing: (typeof MARKET_INPUT_LISTINGS)[number]) => {
    if (!chosenVoucher) {
      setVoucherMsg('No active Agri-Credit Voucher available. Apply with a Biological Collateral Certificate in Finance first.');
      return;
    }
    if (chosenVoucher.remainingAmountUgx < listing.unitPrice) {
      setVoucherMsg(`Voucher balance (UGX ${chosenVoucher.remainingAmountUgx.toLocaleString()}) is below UGX ${listing.unitPrice.toLocaleString()}.`);
      return;
    }
    dispatch({
      type: 'redeem-agri-voucher',
      voucherId: chosenVoucher.id,
      redemption: {
        id: makeRecordId('red'),
        voucherId: chosenVoucher.id,
        supplierName: listing.supplier,
        itemTitle: listing.title,
        amountUgx: listing.unitPrice,
        redeemedAt: new Date().toLocaleString(),
      },
      audit: makeAudit('Closed-loop Agri-Credit voucher redeemed', `${chosenVoucher.id} · ${listing.title} · UGX ${listing.unitPrice.toLocaleString()}`),
    });
    setVoucherMsg(`Redeemed UGX ${listing.unitPrice.toLocaleString()} from ${chosenVoucher.id} with ${listing.supplier} (closed-loop input fulfillment).`);
  };

  const inquireHerbal = (id: string) => update((current) => {
    const net = current.herbalNetwork ?? SEED_HERBAL_NETWORK;
    return {
      ...current,
      herbalNetwork: {
        ...net,
        products: net.products.map((p) => (p.id === id ? { ...p, inquiries: p.inquiries + 1 } : p)),
      },
    };
  }, 'Herbal product inquiry simulated', id);

  return (
    <PageFrame eyebrow="Farm services" title="Poultry market, buyers & closed-loop Agri-Credit inputs" description="Review buyer listings, approved herbal products, and redeem closed-loop Agri-Credit vouchers with verified input suppliers.">
      <Notice>Prices are indicative sample listings only. Closed-loop Agri-Credit vouchers can only be redeemed for verified farm inputs (feed, vaccines, chicks) and never converted to cash.</Notice>
      <div className="buyer-grid">{extension.buyers.map((buyer) => <Card className="buyer-card" key={buyer.id}><div className="row-title"><strong>{buyer.name}</strong><Badge appearance="tint">{buyer.region}</Badge></div><p>{buyer.demand}</p><div className="buyer-price">UGX {buyer.indicativePrice.toLocaleString()} <small>/ {buyer.unit}</small></div><Text>{buyer.product}</Text><Button appearance="primary" onClick={() => inquire(buyer.id)}>Simulate inquiry{buyer.inquiries ? ` · ${buyer.inquiries}` : ''}</Button></Card>)}</div>
      <Panel title="Feed, Vaccine & Hatchery Inputs (Closed-Loop Agri-Credit Redemption)">
        {voucherMsg ? <div className="inline-success" role="status">{voucherMsg}</div> : null}
        {activeVouchers.length > 0 ? (
          <div className="expanded-form" style={{ marginBottom: 10 }}>
            <label>Active Agri-Credit Voucher
              <Select value={chosenVoucher?.id ?? ''} onChange={(_, d) => setSelectedVoucherId(d.value)}>
                {activeVouchers.map((v) => <option key={v.id} value={v.id}>{v.id} · Remaining UGX {v.remainingAmountUgx.toLocaleString()} ({v.issuerInstitution})</option>)}
              </Select>
            </label>
          </div>
        ) : <EmptyNote>No active Digital Agri-Credit Vouchers yet (issued upon Financial Institution approval in Finance / Financial Portal).</EmptyNote>}
        <div className="buyer-grid">
          {MARKET_INPUT_LISTINGS.map((item) => (
            <Card className="buyer-card" key={item.id}>
              <div className="row-title"><strong>{item.title}</strong><Badge appearance="tint">{item.supplier}</Badge></div>
              <div className="buyer-price">UGX {item.unitPrice.toLocaleString()}</div>
              <Button appearance="primary" disabled={!chosenVoucher || chosenVoucher.remainingAmountUgx < item.unitPrice} onClick={() => redeemVoucher(item)}>
                Redeem with Agri-Credit Voucher
              </Button>
            </Card>
          ))}
        </div>
        {credit.redemptions.length > 0 ? (
          <div className="expanded-list" style={{ marginTop: 10 }}>
            {credit.redemptions.map((r) => (
              <div className="expanded-list-item" key={r.id}>
                <strong>{r.itemTitle} · {r.supplierName}</strong>
                <span>Voucher {r.voucherId} · UGX {r.amountUgx.toLocaleString()} · {r.redeemedAt}</span>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>
      <Panel title="Approved Herbal Marketplace Products">
        {herbalProducts.length === 0 ? (
          <EmptyNote>No approved herbal products are currently listed.</EmptyNote>
        ) : (
          <div className="buyer-grid">
            {herbalProducts.map((prod) => (
              <Card className="buyer-card" key={prod.id}>
                <div className="row-title"><strong>{prod.name}</strong><Badge appearance="tint" color="success">{prod.regulatoryStatus}</Badge></div>
                <Text>Supplier: {prod.supplier} · Batch: {prod.batchCode}</Text>
                <Text>Source: {prod.source} · {prod.processingMethod}</Text>
                <div className="buyer-price">UGX {prod.unitPrice.toLocaleString()} <small>/ {prod.unit}</small></div>
                <Button appearance="secondary" onClick={() => inquireHerbal(prod.id)}>
                  Record local product inquiry{prod.inquiries ? ` · ${prod.inquiries}` : ''}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </Panel>
      <Text className="muted-copy">Only reviewed and approved herbal products appear here. Buyer inquiries update a local counter for {state.settings.farmName}; credit approvals remain independent.</Text>
      <ValueChainStrip />
    </PageFrame>
  );
}

export function KnowledgePage() {
  const { extension, update } = useExtension();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All topics');
  const categories = ['All topics', ...Array.from(new Set(extension.articles.map((article) => article.category)))];
  const articles = extension.articles.filter((article) => (category === 'All topics' || article.category === category) && `${article.title} ${article.summary}`.toLowerCase().includes(search.toLowerCase()));
  const updateArticle = (id: string, patch: Partial<KnowledgeArticle>) => update((current) => ({ ...current, articles: current.articles.map((article) => article.id === id ? { ...article, ...patch } : article) }), 'Knowledge record updated', id);
  return (
    <PageFrame eyebrow="Farm services" title="Knowledge centre" description="Search practical, locally available reference articles and manage reading status.">
      <div className="expanded-form knowledge-filter"><label>Search<Input type="search" value={search} onChange={(_, data) => setSearch(data.value)} placeholder="Search farm topics" /></label><label>Topic<Select value={category} onChange={(_, data) => setCategory(data.value)}>{categories.map((item) => <option key={item}>{item}</option>)}</Select></label></div>
      <div className="article-grid">{articles.map((article) => <Card className="article-card" key={article.id}><div className="row-title"><Badge appearance="outline">{article.category}</Badge>{article.read ? <Badge color="success">Read</Badge> : <Badge color="informative">Unread</Badge>}</div><strong>{article.title}</strong><Text>{article.summary}</Text><div className="row-actions"><Button appearance="secondary" icon={<BookmarkRegular />} onClick={() => updateArticle(article.id, { bookmarked: !article.bookmarked })}>{article.bookmarked ? 'Bookmarked' : 'Bookmark'}</Button><Button appearance="primary" icon={<CheckmarkRegular />} onClick={() => updateArticle(article.id, { read: !article.read })}>{article.read ? 'Mark unread' : 'Mark read'}</Button></div></Card>)}</div>
      {!articles.length ? <EmptyNote>No articles match those filters.</EmptyNote> : null}
    </PageFrame>
  );
}

export function CooperativePage() {
  const { extension, update } = useExtension();
  const [requestTitle, setRequestTitle] = useState('');
  const [contribution, setContribution] = useState('');
  const addRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    update((current) => ({ ...current, cooperative: { ...current.cooperative, requests: [{ id: makeRecordId('coop-request'), title: requestTitle.trim(), status: 'Submitted' }, ...current.cooperative.requests] } }), 'Cooperative request recorded', requestTitle.trim());
    setRequestTitle('');
  };
  const recordContribution = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const amount = Number(contribution);
    if (!Number.isFinite(amount) || amount <= 0) return;
    update((current) => ({ ...current, cooperative: { ...current.cooperative, contributions: current.cooperative.contributions + amount } }), 'Cooperative contribution estimate recorded', `UGX ${amount}`);
    setContribution('');
  };
  const toggleMeeting = (id: string) => update((current) => ({ ...current, cooperative: { ...current.cooperative, meetings: current.cooperative.meetings.map((meeting) => meeting.id === id ? { ...meeting, attended: !meeting.attended } : meeting) } }), 'Cooperative meeting attendance updated', id);
  return (
    <PageFrame eyebrow="Farm services" title="Cooperative" description="Track a local membership profile, meeting attendance, contribution estimates, and member requests.">
      <div className="metric-grid"><Metric label="Member reference" value={extension.cooperative.memberId} /><Metric label="Membership" value={extension.cooperative.membership} /><Metric label="Contributions recorded" value={`UGX ${extension.cooperative.contributions.toLocaleString()}`} note="Local tracking total" /><Metric label="Member requests" value={String(extension.cooperative.requests.length)} /></div>
      <Panel title="Meetings"><div className="expanded-list">{extension.cooperative.meetings.map((meeting) => <article className="expanded-list-item" key={meeting.id}><div className="expanded-list-item__body"><strong>{meeting.title}</strong><small>{meeting.date}</small></div><Button appearance="secondary" onClick={() => toggleMeeting(meeting.id)}>{meeting.attended ? 'Attendance recorded' : 'Mark attended'}</Button></article>)}</div></Panel>
      <div className="content-grid content-grid--two">
        <Panel title="Record a contribution estimate"><form className="expanded-form" onSubmit={recordContribution}><label>Amount (UGX)<Input required type="number" min={1} step={1} value={contribution} onChange={(_, data) => setContribution(data.value)} /></label><Button type="submit" appearance="primary">Record locally</Button></form></Panel>
        <Panel title="Submit a member request"><form className="expanded-form" onSubmit={addRequest}><label>Request summary<Input required maxLength={100} value={requestTitle} onChange={(_, data) => setRequestTitle(data.value)} placeholder="e.g. Shared feed order information" /></label><Button type="submit" appearance="primary">Create local request</Button></form></Panel>
      </div>
      <Panel title="Request log">{extension.cooperative.requests.length ? <div className="expanded-list">{extension.cooperative.requests.map((request) => <div className="expanded-list-item" key={request.id}><strong>{request.title}</strong><Badge appearance="outline">{request.status}</Badge></div>)}</div> : <EmptyNote>No member requests recorded.</EmptyNote>}</Panel>
      <Notice>Membership, attendance, and contribution entries are local records, not connected to a cooperative or payment service.</Notice>
    </PageFrame>
  );
}

const deviceCapabilities = {
  'Computer vision camera': ['bird counting', 'flock observation'],
  'Dedicated egg counter': ['egg counting', 'batch reconciliation'],
  'Environmental sensor': ['temperature', 'humidity', 'air quality'],
  'Digital weighing scale': ['weight measurement'],
} satisfies Record<string, DeviceCapability[]>;

type DeviceType = keyof typeof deviceCapabilities;

export function SensorsPage() {
  const { state, dispatch } = useFarm();
  const { extension, update } = useExtension();
  const [deviceName, setDeviceName] = useState('');
  const [deviceType, setDeviceType] = useState<DeviceType>('Computer vision camera');
  const [deviceArea, setDeviceArea] = useState('House 1');
  const [connection, setConnection] = useState<DeviceConnection>('Edge gateway');
  const [manualOverride, setManualOverride] = useState(false);
  const [fanTargetC, setFanTargetC] = useState('26');
  const iotdaStatus = getHuaweiServiceStatuses().find((s) => s.id === 'iotda');

  const addDevice = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = deviceName.trim();
    const area = deviceArea.trim();
    if (!name || !area) return;
    const device: SensorDevice = {
      id: makeRecordId('device'),
      name,
      house: area,
      type: deviceType,
      capabilities: deviceCapabilities[deviceType],
      connection,
      integrationStatus: 'Planned',
      status: 'Offline',
      lastReading: 'No live connection',
      calibratedAt: 'Not calibrated',
      maintenance: false,
    };
    update((current) => ({ ...current, sensors: [device, ...current.sensors] }), 'Hardware device planned', `${device.name} · ${device.type}`);
    setDeviceName('');
  };
  const changeDevice = (device: SensorDevice, patch: Partial<SensorDevice>, action: string) => update((current) => ({ ...current, sensors: current.sensors.map((item) => item.id === device.id ? { ...item, ...patch } : item) }), action, device.name);
  const toggleOverride = () => {
    const next = !manualOverride;
    setManualOverride(next);
    dispatch({
      type: 'add-audit',
      audit: makeAudit(
        next ? 'Ventilation manual override engaged' : 'Ventilation returned to safe limits',
        `House 2 target ${fanTargetC}°C (safe range 18–30°C)`,
      ),
    });
  };
  return (
    <PageFrame eyebrow="Farm services · Huawei Cloud IoTDA" title="Hardware, Coop Biosecurity & IoT Sensors" description="Monitor coop sensors, plan cameras/counters, and manage safe operating limits with manual override logs.">
      <Notice><DeviceEqRegular /> {iotdaStatus?.name}: <strong>{iotdaStatus?.modeLabel}</strong> ({iotdaStatus?.endpointHint}). Planned hardware has no live telemetry until an edge gateway and IoTDA broker are connected.</Notice>
      <Panel title="Safe Coop Equipment Guardrails & Manual Override">
        <div className="expanded-form">
          <label>Safe Max Temperature Limit (°C, 18–32)<Input type="number" min={18} max={32} value={fanTargetC} onChange={(_, d) => setFanTargetC(d.value)} /></label>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10 }}>
            <Button appearance={manualOverride ? 'primary' : 'secondary'} onClick={toggleOverride}>
              {manualOverride ? 'Manual Override Active (Click to Release)' : 'Engage Manual Override'}
            </Button>
          </div>
        </div>
        <Text className="muted-copy" style={{ marginTop: 8 }}>
          Safe operating bounds enforced (18°C–32°C); manual overrides and fault notes are logged in audit history ({state.audit.slice(0, 1)[0]?.action ?? 'No recent override'}).
        </Text>
      </Panel>
      <Panel title="Register hardware">
        <form className="expanded-form" onSubmit={addDevice}>
          <label>Device name<Input required maxLength={70} value={deviceName} onChange={(_, data) => setDeviceName(data.value)} placeholder="e.g. House 2 flock camera" /></label>
          <label>Device type<Select value={deviceType} onChange={(_, data) => setDeviceType(data.value as DeviceType)}>{Object.keys(deviceCapabilities).map((type) => <option key={type}>{type}</option>)}</Select></label>
          <label>Install area<Input required maxLength={50} value={deviceArea} onChange={(_, data) => setDeviceArea(data.value)} placeholder="House, egg line, or store" /></label>
          <label>Connection path<Select value={connection} onChange={(_, data) => setConnection(data.value as DeviceConnection)}><option>Edge gateway</option><option>Wi-Fi</option><option>Ethernet</option><option>USB / serial</option></Select></label>
          <Text className="muted-copy">Planned capabilities: {deviceCapabilities[deviceType].join(', ')}</Text>
          <Button type="submit" appearance="primary" icon={<DeviceEqRegular />}>Add planned device</Button>
        </form>
      </Panel>
      <Panel title="Device registry">
        <div className="expanded-table-wrap"><table className="expanded-table"><thead><tr><th>Device</th><th>Area / type</th><th>Capabilities</th><th>Connection</th><th>Status & reading</th><th>Integration</th><th>Calibration</th><th>Maintenance</th><th>Actions</th></tr></thead><tbody>{extension.sensors.map((device) => <tr key={device.id}><td><strong>{device.name}</strong><small>{device.id}</small></td><td>{device.house}<small>{device.type}</small></td><td>{device.capabilities?.join(', ') ?? 'Not specified'}</td><td>{device.connection ?? 'Not specified'}</td><td><Badge color={device.status === 'Online' ? 'success' : device.status === 'Offline' ? 'subtle' : 'warning'}>{device.status}</Badge><small>{device.lastReading}</small></td><td><Badge appearance="outline">{device.integrationStatus ?? 'Local simulation'}</Badge></td><td>{device.calibratedAt}</td><td>{device.maintenance ? <Badge color="warning">Scheduled</Badge> : <Badge color="success">Not scheduled</Badge>}</td><td className="row-actions"><Button size="small" appearance="secondary" onClick={() => changeDevice(device, { calibratedAt: 'Today' }, 'Sensor calibration noted')}><WrenchScrewdriverRegular /> Calibrate</Button><Button size="small" appearance="subtle" onClick={() => changeDevice(device, { maintenance: !device.maintenance }, 'Sensor maintenance updated')}>{device.maintenance ? 'Clear maintenance' : 'Schedule maintenance'}</Button></td></tr>)}</tbody></table></div>
      </Panel>
      <Notice tone="warning"><CameraRegular /> Camera streams, computer-vision inference, and ammonia/climate events require an on-farm edge gateway or Huawei Cloud IoTDA device connection.</Notice>
      <Text className="muted-copy"><FoodEggRegular /> Calibration and maintenance actions create local notes only; no physical equipment is actuated from this demo browser.</Text>
    </PageFrame>
  );
}

export function FinancePage() {
  const { state, dispatch } = useFarm();
  const { extension, update } = useExtension();
  const [entryType, setEntryType] = useState<'Income' | 'Expense'>('Expense');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [creditInstitution, setCreditInstitution] = useState('Green Acre SACCO');
  const [creditAmount, setCreditAmount] = useState('500000');
  const [creditPurpose, setCreditPurpose] = useState('Starter feed and day-old chick batch input credit');
  const [creditMsg, setCreditMsg] = useState('');

  const income = extension.finance.filter((entry) => entry.type === 'Income').reduce((sum, entry) => sum + entry.amount, 0);
  const expenses = extension.finance.filter((entry) => entry.type === 'Expense').reduce((sum, entry) => sum + entry.amount, 0);
  const trust = calculateTrustScore(state);
  const credit = extension.agriCredit ?? SEED_AGRI_CREDIT;
  const connectOrgs = (extension.connect ?? SEED_CONNECT_STATE).organizations.filter(
    (org) => org.category === 'bank' || org.category === 'sacco' || org.category === 'insurer',
  );
  const financialPartners = connectOrgs.length > 0 ? connectOrgs : SEED_CONNECT_STATE.organizations.filter((o) => o.category === 'bank' || o.category === 'sacco');
  const latestCert = credit.certificates[0];

  const mintCertificate = async () => {
    const certificate = await mintBiologicalCollateralCertificate(state);
    dispatch({
      type: 'mint-collateral-certificate',
      certificate,
      audit: makeAudit('Biological Collateral Certificate minted', `${certificate.id} · Trust Score ${certificate.trustScore}/100 · ${certificate.bcsMode}`),
    });
    setCreditMsg(`Certificate ${certificate.id} minted (${certificate.bcsMode}) with SHA-256 digest.`);
  };

  const submitCreditApplication = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!latestCert) {
      setCreditMsg('Mint a Biological Collateral Certificate first.');
      return;
    }
    const requested = Number(creditAmount);
    if (!Number.isFinite(requested) || requested <= 0) return;
    const appId = makeRecordId('AGRI-APP').toUpperCase();
    dispatch({
      type: 'submit-agri-credit-application',
      application: {
        id: appId,
        certificateId: latestCert.id,
        farmerName: state.settings.profileName,
        farmName: state.settings.farmName,
        institutionName: creditInstitution,
        requestedAmountUgx: requested,
        purpose: creditPurpose.trim(),
        trustScoreAtSubmission: trust.score,
        status: 'Pending independent assessment',
        createdAt: new Date().toLocaleDateString(),
      },
      audit: makeAudit('Agri-Credit application submitted', `${appId} · ${creditInstitution} · UGX ${requested.toLocaleString()}`),
    });
    setCreditMsg(`Application ${appId} submitted to ${creditInstitution}. Credit approval remains strictly independent.`);
  };

  const addEntry = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return;
    const entry: FinanceEntry = { id: makeRecordId('finance'), date: new Date().toLocaleDateString(), type: entryType, category: category.trim(), amount: value, note: note.trim() };
    update((current) => ({ ...current, finance: [entry, ...current.finance] }), 'Finance ledger entry added', `${entry.type} · UGX ${entry.amount}`);
    setCategory(''); setAmount(''); setNote('');
  };
  return (
    <PageFrame eyebrow="Farm services · FLOCKORA Agri-Credit" title="Farm finance & Biological Collateral" description="Track farm ledger, compute your transparent FLOCKORA Trust Score, mint SHA-256 / BCS collateral certificates, and request closed-loop input credit.">
      <Notice tone="warning"><WalletRegular /> Trust Scores and Biological Collateral Certificates summarize local/consented farm records. Financial institutions independently assess every application; FLOCKORA never auto-approves loans or guarantees financing.</Notice>
      <div className="metric-grid">
        <Metric label="FLOCKORA Trust Score" value={`${trust.score} / 100`} note="Derived from flocks, eggs, housing & captures" />
        <Metric label="Recorded income" value={`UGX ${income.toLocaleString()}`} />
        <Metric label="Recorded expenses" value={`UGX ${expenses.toLocaleString()}`} />
        <Metric label="Active Credit Vouchers" value={String(credit.vouchers.filter((v) => v.status === 'Active').length)} note="Closed-loop input vouchers only" />
      </div>

      <Panel title="Biological Collateral & Trust Score Breakdown (Huawei Cloud BCS / SHA-256 Fallback)">
        {creditMsg ? <div className="inline-success" role="status">{creditMsg}</div> : null}
        <div className="content-grid content-grid--two" style={{ alignItems: 'center', marginBottom: 10 }}>
          <RadialGauge value={trust.score} label="FLOCKORA Trust Score" sublabel="Biological collateral readiness" unit="/100" tone="brand" size={136} />
          <BarChartVisual
            title="Income vs Expense vs Voucher Capacity"
            data={[
              { label: 'Income', value: income, tone: 'brand' },
              { label: 'Expenses', value: expenses, tone: 'warning' },
              { label: 'Vouchers', value: credit.vouchers.reduce((s, v) => s + v.remainingAmountUgx, 0), tone: 'accent' },
            ]}
          />
        </div>
        <div className="expanded-list">
          {trust.components.map((c) => (
            <div className="expanded-list-item" key={c.label}>
              <div><strong>{c.label}</strong><small>{c.detail}</small></div>
              <Badge appearance="tint" color="informative">{c.points} / {c.maxPoints} pts</Badge>
            </div>
          ))}
        </div>
        <div className="hero-actions" style={{ marginTop: 10 }}>
          <Button appearance="primary" onClick={() => void mintCertificate()}>Mint Biological Collateral Certificate</Button>
        </div>
        {credit.certificates.length > 0 ? (
          <div className="expanded-list" style={{ marginTop: 10 }}>
            {credit.certificates.map((cert) => (
              <div className="expanded-list-item" key={cert.id}>
                <div className="expanded-list-item__body">
                  <strong>{cert.id} · {cert.totalBirds} birds · Trust Score {cert.trustScore}/100</strong>
                  <small>SHA-256: <code>{cert.sha256Digest.slice(0, 32)}…</code> · Mode: {cert.bcsMode}</small>
                </div>
                <Badge appearance="tint" color="success">{cert.status}</Badge>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>

      <Panel title="Apply for Closed-Loop Input Credit (Requires Financial Institution Assessment)">
        <form className="expanded-form" onSubmit={submitCreditApplication}>
          <label>Partner Institution<Select value={creditInstitution} onChange={(_, d) => setCreditInstitution(d.value)}>{financialPartners.map((org) => <option key={org.id} value={org.name}>{org.name} ({org.verificationStatus})</option>)}</Select></label>
          <label>Requested Credit Line (UGX)<Input required type="number" min={50000} step={10000} value={creditAmount} onChange={(_, d) => setCreditAmount(d.value)} /></label>
          <label className="expanded-form__wide">Input Purpose (Feed / Chicks / Vaccines)<Input required value={creditPurpose} onChange={(_, d) => setCreditPurpose(d.value)} /></label>
          <Button type="submit" appearance="primary" disabled={!latestCert}>Submit to Institution for Independent Review</Button>
        </form>
        {credit.applications.length > 0 ? (
          <div className="expanded-list" style={{ marginTop: 10 }}>
            {credit.applications.map((app) => (
              <div className="expanded-list-item" key={app.id}>
                <div><strong>{app.id} · {app.institutionName} · UGX {app.requestedAmountUgx.toLocaleString()}</strong><small>{app.purpose} · Cert {app.certificateId}</small></div>
                <Badge appearance="tint" color={app.status === 'Approved' ? 'success' : app.status === 'Rejected' ? 'danger' : 'warning'}>{app.status}</Badge>
              </div>
            ))}
          </div>
        ) : null}
      </Panel>

      <Panel title="Add a ledger record"><form className="expanded-form" onSubmit={addEntry}><label>Type<Select value={entryType} onChange={(_, data) => setEntryType(data.value as 'Income' | 'Expense')}><option>Expense</option><option>Income</option></Select></label><label>Category<Input required maxLength={40} value={category} onChange={(_, data) => setCategory(data.value)} placeholder="Feed, sales, utilities…" /></label><label>Amount (UGX)<Input required type="number" min={1} step={1} value={amount} onChange={(_, data) => setAmount(data.value)} /></label><label>Note<Input maxLength={100} value={note} onChange={(_, data) => setNote(data.value)} /></label><Button type="submit" appearance="primary">Add local entry</Button></form></Panel>
      <Panel title="Ledger"><div className="expanded-table-wrap"><table className="expanded-table"><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Amount</th><th>Note</th></tr></thead><tbody>{extension.finance.map((entry) => <tr key={entry.id}><td>{entry.date}</td><td><Badge appearance="outline">{entry.type}</Badge></td><td>{entry.category}</td><td>UGX {entry.amount.toLocaleString()}</td><td>{entry.note}</td></tr>)}</tbody></table></div></Panel>
      <Text className="muted-copy">Closed-loop credit vouchers issued on approval appear in Marketplace for input redemption. Huawei Cloud adapter status: {getHuaweiServiceStatuses().find((s) => s.id === 'bcs')?.modeLabel}.</Text>
    </PageFrame>
  );
}

export function AdminPage() {
  const { state, extension, update } = useExtension();
  const setRole = (user: LocalUser, role: LocalUser['role']) => update((current) => ({ ...current, users: current.users.map((item) => item.id === user.id ? { ...item, role } : item) }), 'Local user role updated', `${user.name} · ${role}`);
  return (
    <PageFrame eyebrow="Administration" title="Admin & local audit" description="Review local profile roles and the activity trail; no user directory or access provider is connected.">
      <Notice>All profiles and role settings are local-only examples on this device. Changing a role has no effect on access control outside this browser.</Notice>
      <Panel title="Local profiles & roles"><div className="expanded-table-wrap"><table className="expanded-table"><thead><tr><th>Profile</th><th>Status</th><th>Local role</th></tr></thead><tbody>{extension.users.map((user) => <tr key={user.id}><td>{user.name}<small>{user.id}</small></td><td><Badge appearance="outline">{user.status}</Badge></td><td><Select aria-label={`Role for ${user.name}`} value={user.role} onChange={(_, data) => setRole(user, data.value as LocalUser['role'])}><option>Owner</option><option>Farm manager</option><option>Worker</option><option>Read only</option></Select></td></tr>)}</tbody></table></div></Panel>
      <Panel title="Recent local audit activity">
        {state.audit.length ? <div className="expanded-list">{state.audit.slice(0, 20).map((event) => <div className="expanded-list-item" key={event.id}><div className="expanded-list-item__body"><strong>{event.action}</strong><small>{event.detail} · {event.occurredAt}</small></div></div>)}</div> : <EmptyNote>No audit events recorded.</EmptyNote>}
      </Panel>
      <Text className="muted-copy">Audit entries remain in browser storage and may be cleared through the existing local reset in Settings.</Text>
    </PageFrame>
  );
}
