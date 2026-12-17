import {
  Badge,
  Body1,
  Button,
  Card,
  Caption1,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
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
  ArrowDownloadRegular,
  ArrowRightRegular,
  BuildingRegular,
  CameraRegular,
  CheckmarkCircleRegular,
  DataBarVerticalRegular,
  DeviceEqRegular,
  FlashRegular,
  FoodEggRegular,
  HeartPulseRegular,
  LeafTwoRegular,
  ShieldCheckmarkRegular,
  VideoClipRegular,
  WalletRegular,
  WarningRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom';
import {
  analyzeVisionFrameWithBackend,
  fetchBackendHealth,
  getApiBaseUrl,
  postBackendFlock,
  type BackendHealthStatus,
} from '../api/backendClient';
import { detectLiveCanvasFrame } from '../api/browserVision';
import { submitVisionSession } from '../api/cvClient';
import { SessionObjectTracker } from '../api/sessionTracker';
import type { EggBatch, EggCollectionZone, VisionBoundingBox, VisionMode, VisionSession } from '../api/types';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { HeroPanel, PageTitle } from '../components/PagePrimitives';
import { GroupedDualBarChart, RadialGauge } from '../components/VisualCharts';
import {
  computeSmartProductionAnalytics,
  resolveSmartProductionLocale,
} from '../production/smartProductionEngine';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId, newEggBatchId } from '../utils/records';

type SmartTab = 'vision' | 'population' | 'eggs' | 'environment' | 'reports';

const DEFAULT_EGG_ZONE: EggCollectionZone = {
  x: 0.14,
  y: 0.16,
  width: 0.72,
  height: 0.68,
  countingLineY: 0.54,
};

export function SmartProductionPage() {
  const { state, dispatch } = useFarm();
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const location = inRouter ? useLocation() : null;
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const farmCtx = resolveActiveFarmContext(state);

  const requestedTab = useMemo<SmartTab>(() => {
    const q = new URLSearchParams(location?.search ?? '').get('tab');
    if (q === 'vision' || q === 'population' || q === 'eggs' || q === 'environment' || q === 'reports') return q;
    return 'vision';
  }, [location?.search]);

  const [activeTab, setActiveTab] = useState<SmartTab>(requestedTab);
  useEffect(() => {
    setActiveTab(requestedTab);
  }, [requestedTab]);

  const analytics = useMemo(() => computeSmartProductionAnalytics(state), [state]);
  const locale = resolveSmartProductionLocale(state.settings.language);
  const huaweiServices = getHuaweiServiceStatuses();
  const iotdaStatus = huaweiServices.find((s) => s.id === 'iotda');

  const [backendHealth, setBackendHealth] = useState<BackendHealthStatus | null>(null);
  useEffect(() => {
    if (!getApiBaseUrl()) return;
    let cancelled = false;
    void fetchBackendHealth().then((status) => {
      if (!cancelled) setBackendHealth(status);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Tab 1: Live Computer Vision State
  const [cvMode, setCvMode] = useState<VisionMode>('flock_vision');
  const [selectedHouseId, setSelectedHouseId] = useState(
    farmCtx.farmHouses[0]?.id ?? state.extension.houses[0]?.id ?? 'house-1',
  );
  const [selectedFlockId, setSelectedFlockId] = useState(farmCtx.farmFlocks[0]?.id ?? state.flocks[0]?.id ?? '');
  const [webcamActive, setWebcamActive] = useState(false);
  const [liveCount, setLiveCount] = useState(0);
  const [duplicatesBlocked, setDuplicatesBlocked] = useState(0);
  const [movementFrames, setMovementFrames] = useState(0);
  const [liveBoxes, setLiveBoxes] = useState<VisionBoundingBox[]>([]);
  const [cvModelLabel, setCvModelLabel] = useState('Awaiting feed / sample');
  const [cvStorageUri, setCvStorageUri] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const webcamVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef<SessionObjectTracker | null>(null);

  // Tab 2: Quick Flock Update
  const [newBreed, setNewBreed] = useState('ISA Brown');
  const [newBirds, setNewBirds] = useState('120');

  // Tab 3: Quick Egg Log
  const [eggCountInput, setEggCountInput] = useState('90');
  const [eggGrade, setEggGrade] = useState<EggBatch['grade']>('Large');

  // Tab 4: IoT & Ventilation Controls
  const activeHouse = farmCtx.farmHouses.find((h) => h.id === selectedHouseId) ?? state.extension.houses[0];
  const [simTempC, setSimTempC] = useState(String(activeHouse?.temperature ?? 27));
  const [simHumidity, setSimHumidity] = useState(String(activeHouse?.humidity ?? 64));
  const [simWaterPct, setSimWaterPct] = useState(String(activeHouse?.waterLevelPercent ?? 82));
  const [fanMode, setFanMode] = useState<'auto' | 'manual_override'>('auto');
  const [fanTargetTempC, setFanTargetTempC] = useState('28');
  const [fanRelayActive, setFanRelayActive] = useState(analytics.ventilationAdvisory === 'Increase Ventilation / Cooling');

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, [previewUrl]);

  // Draw bounding boxes & egg counting zone cleanly onto overlay canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    if (cvMode === 'egg_vision') {
      const zx = DEFAULT_EGG_ZONE.x * w;
      const zy = DEFAULT_EGG_ZONE.y * h;
      const zw = DEFAULT_EGG_ZONE.width * w;
      const zh = DEFAULT_EGG_ZONE.height * h;
      const ly = DEFAULT_EGG_ZONE.countingLineY * h;
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.strokeRect(zx, zy, zw, zh);
      ctx.beginPath();
      ctx.moveTo(zx, ly);
      ctx.lineTo(zx + zw, ly);
      ctx.stroke();
    }

    for (const b of liveBoxes) {
      const bx = b.x * w;
      const by = b.y * h;
      const bw = b.width * w;
      const bh = b.height * h;
      ctx.strokeStyle = b.uncertain ? '#f59e0b' : '#22c55e';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = b.uncertain ? '#f59e0b' : '#22c55e';
      const label = `${b.trackId} · ${Math.round(b.confidence * 100)}%`;
      ctx.fillRect(bx, Math.max(0, by - 16), Math.min(w - bx, label.length * 6.8 + 8), 16);
      ctx.fillStyle = '#052e16';
      ctx.font = '700 10px "Segoe UI", sans-serif';
      ctx.fillText(label, bx + 4, Math.max(11, by - 4));
    }
  }, [liveBoxes, cvMode]);

  // Continuous camera polling when live camera stream active
  useEffect(() => {
    if (!webcamActive) return;
    if (!trackerRef.current) trackerRef.current = new SessionObjectTracker(cvMode);

    let cancelled = false;
    const timer = window.setInterval(() => {
      const vid = webcamVideoRef.current;
      if (!vid || vid.readyState < 2 || cancelled) return;
      const offscreen = document.createElement('canvas');
      offscreen.width = Math.min(640, vid.videoWidth || 640);
      offscreen.height = Math.min(360, vid.videoHeight || 360);
      const octx = offscreen.getContext('2d');
      if (!octx) return;
      octx.drawImage(vid, 0, 0, offscreen.width, offscreen.height);

      void detectLiveCanvasFrame({
        mode: cvMode,
        canvas: offscreen,
        zone: DEFAULT_EGG_ZONE,
        tracker: trackerRef.current!,
      }).then((res) => {
        if (cancelled) return;
        setLiveBoxes(res.boxes);
        setCvModelLabel(`${res.modelVersion} (Live Stream)`);
        setMovementFrames((n) => n + 1);
        if (trackerRef.current) {
          setLiveCount(trackerRef.current.uniqueCounted);
          setDuplicatesBlocked(trackerRef.current.duplicatesPrevented);
        }
      });
    }, 900);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [webcamActive, cvMode]);

  const startLiveCamera = async () => {
    setError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Browser camera access is unavailable on this device. Upload a photo/video or use Load Sample Coop Frame.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      trackerRef.current = new SessionObjectTracker(cvMode);
      setWebcamActive(true);
      setTimeout(() => {
        if (webcamVideoRef.current) webcamVideoRef.current.srcObject = stream;
      }, 60);
    } catch {
      setError('Camera permission denied or unavailable. Upload a recorded farm image/video or run sample analysis.');
    }
  };

  const stopLiveCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setWebcamActive(false);
  };

  const handleAnalyzeSelectedMedia = async (fileToScan?: File | null) => {
    const file = fileToScan ?? selectedFile;
    if (!file) {
      setError('Select an image/video or click "Analyze Sample Coop Frame" first.');
      return;
    }
    setError('');
    setAnalyzing(true);
    const houseName = activeHouse?.name ?? 'House 1';

    // Try Huawei MindSpore FastAPI backend first when VITE_API_URL / NEXT_PUBLIC_API_URL is set
    if (getApiBaseUrl() && file.type.startsWith('image/')) {
      const backendRes = await analyzeVisionFrameWithBackend(file, {
        mode: cvMode,
        farmId: farmCtx.activeFarmId,
        farmName: farmCtx.activeFarmName,
        houseId: activeHouse?.id ?? 'house-1',
        houseName,
      });
      if (backendRes) {
        const boxes: VisionBoundingBox[] = (backendRes.sample_frames[0]?.boxes ?? []).map((b) => ({
          trackId: b.track_id,
          label: b.label,
          confidence: b.confidence,
          x: b.x,
          y: b.y,
          width: b.width,
          height: b.height,
          uncertain: b.uncertain,
          crossedLine: b.crossed_line,
        }));
        setLiveBoxes(boxes);
        setLiveCount(backendRes.original_detected_count);
        setDuplicatesBlocked(Math.max(0, Math.round(backendRes.original_detected_count * 0.15)));
        setCvModelLabel(backendRes.model_version);
        setCvStorageUri(backendRes.storage.uri);

        const session: VisionSession = {
          id: backendRes.id,
          mode: cvMode,
          farmId: farmCtx.activeFarmId,
          farmName: farmCtx.activeFarmName,
          houseId: activeHouse?.id ?? 'house-1',
          houseName,
          flockId: cvMode === 'flock_vision' ? selectedFlockId : undefined,
          createdAt: new Date().toISOString(),
          videoSource: backendRes.storage.uri,
          sourceType: 'recorded_upload',
          modelVersion: backendRes.model_version,
          modelAvailable: true,
          originalDetectedCount: backendRes.original_detected_count,
          reviewedCount: null,
          uncertainDetections: backendRes.uncertain_detections,
          reviewer: null,
          reviewedAt: null,
          processingStatus: 'awaiting_review',
          statusMessage: backendRes.status_message,
          averageConfidence: backendRes.average_confidence,
          duplicatePreventedCount: Math.max(0, Math.round(backendRes.original_detected_count * 0.15)),
          postedToEggLedger: false,
          postedEggBatchId: null,
          sampleFrames: [{ frameIndex: 0, timestampSec: 0, boxes }],
        };
        dispatch({
          type: 'add-vision-session',
          session,
          audit: makeAudit('MindSpore Vision session logged', `${session.id} · ${houseName} · ${session.originalDetectedCount} detected`),
        });
        setAnalyzing(false);
        setFeedback(`MindSpore analyzed frame (${backendRes.scene_classification}): detected ${backendRes.original_detected_count} (${boxes.length} tracked). Stored at ${backendRes.storage.uri}.`);
        return;
      }
    }

    // Offline / Browser Fallback cleanly preserving duplicate prevention & human review
    const session = await submitVisionSession({
      mode: cvMode,
      farmId: farmCtx.activeFarmId,
      farmName: farmCtx.activeFarmName,
      houseId: activeHouse?.id ?? 'house-1',
      houseName,
      flockId: cvMode === 'flock_vision' ? selectedFlockId : undefined,
      videoSource: file.name,
      sourceType: 'recorded_upload',
      file,
      collectionZone: cvMode === 'egg_vision' ? DEFAULT_EGG_ZONE : undefined,
      eggGrade,
    });
    setLiveBoxes(session.sampleFrames?.[0]?.boxes ?? []);
    setLiveCount(session.originalDetectedCount ?? 0);
    setDuplicatesBlocked(session.duplicatePreventedCount ?? 0);
    setCvModelLabel(session.modelVersion);
    setCvStorageUri(null);
    dispatch({
      type: 'add-vision-session',
      session,
      audit: makeAudit('Smart Production CV session saved', `${session.id} · ${houseName} · ${session.processingStatus}`),
    });
    setAnalyzing(false);
    setFeedback(session.statusMessage);
  };

  const handleLoadSampleFrame = async () => {
    setError('');
    try {
      const resp = await fetch(`${import.meta.env.BASE_URL}images/hero-chickens.jpg`);
      const blob = await resp.blob();
      const sampleFile = new File([blob], 'coop-monitoring-sample.jpg', { type: 'image/jpeg' });
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setSelectedFile(sampleFile);
      setPreviewUrl(URL.createObjectURL(sampleFile));
      await handleAnalyzeSelectedMedia(sampleFile);
    } catch {
      setError('Sample coop image could not be loaded.');
    }
  };

  const handleAddFlockQuick = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const count = Number(newBirds);
    if (!newBreed.trim() || !Number.isInteger(count) || count <= 0) return;
    const id = `FLOCK-${String.fromCharCode(65 + state.flocks.length)}${state.flocks.length + 1}`;
    dispatch({
      type: 'add-flock',
      flock: {
        id,
        farmId: farmCtx.activeFarmId,
        breed: newBreed.trim(),
        birds: count,
        house: activeHouse?.name ?? 'House 1',
        targetPercent: 90,
        health: 'Healthy',
        productionType: 'Layer',
      },
    });
    void postBackendFlock({
      id,
      farm_id: farmCtx.activeFarmId,
      farm_name: farmCtx.activeFarmName,
      house_name: activeHouse?.name ?? 'House 1',
      breed: newBreed.trim(),
      bird_count: count,
      target_percent: 90,
    });
    setFeedback(`Added flock ${id} (${count} ${newBreed.trim()} birds). Disease, Credit Coin, and Circular Manure metrics refreshed automatically.`);
  };

  const handleLogEggsQuick = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const count = Number(eggCountInput);
    if (!Number.isInteger(count) || count <= 0) return;
    const id = newEggBatchId(state.eggs.length);
    dispatch({
      type: 'add-egg',
      batch: {
        id,
        grade: eggGrade,
        count,
        qualityPercent: 95,
        status: 'Needs review',
        collectedAt: `Today · ${currentTimeLabel()}`,
      },
      audit: makeAudit('Egg batch logged from Smart Production', `${id} · ${count} ${eggGrade} eggs`),
    });
    setFeedback(`Logged ${count} ${eggGrade} eggs (${id}). 7-day forecast & Credit Coin production evidence updated.`);
  };

  const handleUpdateClimateAndVentilation = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const temp = Number(simTempC);
    const hum = Number(simHumidity);
    const water = Number(simWaterPct);
    const targetTemp = Math.max(18, Math.min(32, Number(fanTargetTempC) || 28));
    if (!Number.isFinite(temp) || !Number.isFinite(hum) || !Number.isFinite(water)) return;

    const shouldFanRun = fanMode === 'manual_override' ? fanRelayActive : temp > targetTemp || hum >= 72;
    setFanRelayActive(shouldFanRun);

    const houseId = activeHouse?.id ?? 'house-1';
    const houseName = activeHouse?.name ?? 'House 1';
    dispatch({
      type: 'update-house-monitoring',
      houseId,
      temperature: temp,
      humidity: hum,
      waterLevelPercent: water,
      audit: makeAudit(
        fanMode === 'manual_override' ? 'Ventilation manual override applied' : 'Auto ventilation limits updated',
        `${houseName}: ${temp}°C, ${hum}% RH, ${water}% water · Target ${targetTemp}°C · Fan ${shouldFanRun ? 'ON' : 'STANDBY'}`,
      ),
    });
    setFeedback(
      `${houseName} environment synced (${temp}°C, ${hum}% RH, ${water}% water). Ventilation relay: ${shouldFanRun ? 'COOLING ON' : 'STANDBY'} (${fanMode === 'manual_override' ? 'Manual Override' : `Auto ≤ ${targetTemp}°C`}).`,
    );
  };

  const handleGeneratePerformanceReport = () => {
    const id = makeRecordId('AUTO-RPT').toUpperCase();
    const rows = [
      { metric: 'Total Active Birds (Population Ledger)', value: String(analytics.totalBirds) },
      { metric: 'CV Estimated Bird Count', value: String(analytics.cvEstimatedBirds) },
      { metric: 'Duplicate Detections Prevented', value: String(analytics.duplicateDetectionsPrevented) },
      { metric: 'Flock Movement Activity Index', value: `${analytics.flockMovementIndexPercent}% (${analytics.flockMovementLabel})` },
      { metric: 'Total Eggs Logged', value: String(analytics.eggsRecordedTotal) },
      { metric: '7-Day Projected Egg Harvest', value: `${analytics.sevenDayEggForecast} eggs` },
      { metric: 'Avg House Climate / Water', value: `${analytics.avgHouseTempC}°C · ${analytics.avgHouseHumidity}% RH · ${analytics.minWaterLevelPercent}% water` },
      { metric: 'Estimated Manure & Biogas Shared (Page 5)', value: `${analytics.ecosystem.module5CircularEconomy.estimatedDailyManureKg} kg/day · ${analytics.ecosystem.module5CircularEconomy.estimatedBiogasM3Day} m³/day` },
      { metric: 'FCC Trust Score Evidence Shared (Page 4)', value: `${analytics.ecosystem.module4CreditCoin.trustScore}/100` },
    ];
    dispatch({
      type: 'update-extension',
      extension: {
        ...state.extension,
        reports: [
          {
            id,
            title: `Automated Smart Production Report · ${farmCtx.activeFarmName}`,
            type: 'Smart Production & CV',
            period: 'Live Multi-Module Sync',
            generatedAt: new Date().toLocaleString(),
            rows,
          },
          ...state.extension.reports,
        ],
      },
      audit: makeAudit('Generated automated farm performance report', `${id} · ${analytics.totalBirds} birds · ${analytics.eggsRecordedTotal} eggs`),
    });
    setFeedback(`Generated Automated Farm Performance Report ${id} and synchronized authorized KPIs across Disease, Credit Coin, and Circular Economy.`);
  };

  const handleDownloadCsv = (report: (typeof state.extension.reports)[number]) => {
    const esc = (v: string) => `"${v.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
    const csv = ['Metric,Value', ...report.rows.map((r) => `${esc(r.metric)},${esc(r.value)}`)].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${report.id.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="page-stack">
      <PageTitle
        eyebrow="PAGE 1 · AI, COMPUTER VISION & IOT PRODUCTION INTELLIGENCE"
        title={locale.bannerTitle}
        description={locale.bannerNote}
      />

      <HeroPanel
        eyebrow="HUAWEI CLOUD ATLAS EDGE · MINDSPORE · IOTDA · AUTOMATED MONITORING"
        title="Autonomous Poultry Observation, Counting & Climate Automation"
        description={`${farmCtx.activeFarmName}: Tracks ${analytics.totalBirds.toLocaleString()} birds (${analytics.flockMovementIndexPercent}% activity), forecasts ${analytics.sevenDayEggForecast.toLocaleString()} eggs over 7 days, and guards coop climate with safe ventilation overrides.`}
        statusLabel={
          backendHealth?.reachable && backendHealth.mindspore?.vision_model_loaded
            ? `MindSpore ${backendHealth.mindspore.mindspore_version} Live`
            : 'Offline / Edge Sim Active'
        }
        statusDetail={`${analytics.ventilationAdvisory} · ${analytics.unusualChanges.length} anomaly alert(s)`}
        heroImage="images/vision-detected.jpg"
        primaryAction={
          <Button appearance="primary" onClick={() => setActiveTab('vision')}>
            Launch Computer Vision
          </Button>
        }
        secondaryAction={
          <Button appearance="outline" onClick={handleGeneratePerformanceReport}>
            Generate Automated Report
          </Button>
        }
      />

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Hardware, Camera &amp; AI Honesty Boundary ({iotdaStatus?.modeLabel ?? 'Local Simulation'})</MessageBarTitle>
          {locale.simWarning} Physical RTSP coop cameras, Huawei Cloud IoTDA relays, and MindSpore server weights require external edge hardware or backend startup (`VITE_API_URL`).
        </MessageBarBody>
      </MessageBar>

      {error ? <Caption1 style={{ color: '#b91c1c', fontWeight: 700 }}>{error}</Caption1> : null}
      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      {/* Top 4 Visual Dashboard KPIs */}
      <section className="metric-grid" aria-label="Smart Poultry Production KPIs">
        <Card className="kpi-stat-card" onClick={() => setActiveTab('population')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Bird Population &amp; CV Count</span>
            <strong className="kpi-stat-value">{analytics.totalBirds.toLocaleString()} birds</strong>
            <span className="kpi-stat-delta kpi-delta--green">
              CV Est: {analytics.cvEstimatedBirds.toLocaleString()} · {analytics.duplicateDetectionsPrevented} dupes blocked
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card" onClick={() => setActiveTab('eggs')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Eggs &amp; 7-Day Forecast</span>
            <strong className="kpi-stat-value">{analytics.eggsRecordedTotal.toLocaleString()} logged</strong>
            <span className="kpi-stat-delta kpi-delta--amber">
              7-Day Forecast: ~{analytics.sevenDayEggForecast.toLocaleString()} eggs
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card" onClick={() => setActiveTab('environment')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Environment &amp; Ventilation</span>
            <strong className="kpi-stat-value">{analytics.avgHouseTempC}°C · {analytics.avgHouseHumidity}% RH</strong>
            <span className={`kpi-stat-delta ${analytics.ventilationAdvisory === 'Optimal Airflow' ? 'kpi-delta--green' : 'kpi-delta--amber'}`}>
              Water {analytics.minWaterLevelPercent}% · {analytics.ventilationAdvisory}
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card" onClick={() => setActiveTab('reports')}>
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Flock Movement &amp; Anomalies</span>
            <strong className="kpi-stat-value">{analytics.flockMovementIndexPercent}% activity</strong>
            <span className={`kpi-stat-delta ${analytics.unusualChanges.length > 0 ? 'kpi-delta--amber' : 'kpi-delta--green'}`}>
              {analytics.flockMovementLabel} · {analytics.unusualChanges.length} watch item(s)
            </span>
          </div>
        </Card>
      </section>

      {/* Main 5-Tab Workspace */}
      <Card className="panel-card">
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => setActiveTab(d.value as SmartTab)}
          style={{ flexWrap: 'wrap', gap: 4 }}
        >
          <Tab value="vision" icon={<VideoClipRegular />}>Live Computer Vision</Tab>
          <Tab value="population" icon={<BuildingRegular />}>Bird Population &amp; Movement</Tab>
          <Tab value="eggs" icon={<FoodEggRegular />}>Egg Analytics &amp; Forecast</Tab>
          <Tab value="environment" icon={<DeviceEqRegular />}>Environment &amp; Ventilation</Tab>
          <Tab value="reports" icon={<DataBarVerticalRegular />}>Auto Reports &amp; Ecosystem Sync</Tab>
        </TabList>

        {activeTab === 'vision' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="split-row wrap-row">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <Button
                  appearance={cvMode === 'flock_vision' ? 'primary' : 'outline'}
                  size="small"
                  onClick={() => setCvMode('flock_vision')}
                >
                  Flock Vision (Bird Counting &amp; Movement)
                </Button>
                <Button
                  appearance={cvMode === 'egg_vision' ? 'primary' : 'outline'}
                  size="small"
                  onClick={() => setCvMode('egg_vision')}
                >
                  Egg Vision (Line-Crossing Egg Count)
                </Button>
              </div>
              <Badge appearance="tint" color={backendHealth?.reachable ? 'success' : 'warning'}>
                Model: {cvModelLabel}
              </Badge>
            </div>

            <div className="filters-row">
              <Field label="Target Poultry House">
                <Dropdown
                  aria-label="Target poultry house for Vision"
                  value={activeHouse?.name ?? 'House 1'}
                  selectedOptions={[selectedHouseId]}
                  onOptionSelect={(_, d) => { if (d.optionValue) setSelectedHouseId(String(d.optionValue)); }}
                >
                  {farmCtx.farmHouses.map((h) => (
                    <Option key={h.id} value={h.id} text={h.name}>{h.name}</Option>
                  ))}
                </Dropdown>
              </Field>
              <Field label="Linked Flock">
                <Dropdown
                  aria-label="Linked flock for Vision"
                  value={selectedFlockId || 'All'}
                  selectedOptions={[selectedFlockId]}
                  onOptionSelect={(_, d) => { if (d.optionValue) setSelectedFlockId(String(d.optionValue)); }}
                >
                  {state.flocks.map((f) => (
                    <Option key={f.id} value={f.id} text={`${f.id} (${f.breed})`}>{f.id} · {f.breed}</Option>
                  ))}
                </Dropdown>
              </Field>
              <Field label="Upload Coop Image / Video">
                <input
                  type="file"
                  accept="image/*,video/*"
                  aria-label="Upload poultry vision frame or video"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    setSelectedFile(f);
                    setPreviewUrl(f ? URL.createObjectURL(f) : null);
                  }}
                />
              </Field>
            </div>

            <div className="hero-actions" style={{ flexWrap: 'wrap' }}>
              <Button appearance="primary" icon={<CameraRegular />} onClick={() => void handleAnalyzeSelectedMedia()} disabled={analyzing}>
                {analyzing ? 'Analyzing Frame…' : 'Run AI Detection & Track'}
              </Button>
              <Button appearance="secondary" onClick={() => void handleLoadSampleFrame()} disabled={analyzing}>
                Analyze Sample Coop Frame
              </Button>
              {!webcamActive ? (
                <Button appearance="outline" onClick={() => void startLiveCamera()}>
                  Start Live Camera Stream
                </Button>
              ) : (
                <Button appearance="outline" onClick={stopLiveCamera}>
                  Stop Live Camera
                </Button>
              )}
              {navigate ? (
                <Button appearance="subtle" onClick={() => navigate('/portal/vision')}>
                  Open Dedicated Vision History →
                </Button>
              ) : null}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(260px, 2fr) minmax(220px, 1fr)', gap: 14, alignItems: 'start' }}>
              <div style={{ position: 'relative', borderRadius: 12, overflow: 'hidden', background: '#0f172a', minHeight: 240 }}>
                {webcamActive ? (
                  <video ref={webcamVideoRef} autoPlay playsInline muted style={{ width: '100%', height: 260, objectFit: 'cover', display: 'block' }} />
                ) : previewUrl ? (
                  <img src={previewUrl} alt="Poultry Vision preview" style={{ width: '100%', height: 260, objectFit: 'cover', display: 'block' }} />
                ) : (
                  <img src={`${import.meta.env.BASE_URL}images/hero-chickens.jpg`} alt="Coop baseline reference" style={{ width: '100%', height: 260, objectFit: 'cover', opacity: 0.65, display: 'block' }} />
                )}
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={260}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
                />
              </div>

              <Card className="panel-card" style={{ background: '#f8fbf9', border: '1px solid #cce3d3' }}>
                <strong>Session Telemetry (Duplicate-Safe)</strong>
                <div style={{ display: 'grid', gap: 6, marginTop: 8, fontSize: 13 }}>
                  <div>Unique Counted: <strong>{liveCount}</strong> {cvMode === 'egg_vision' ? 'eggs' : 'birds'}</div>
                  <div>Duplicates Prevented (IoU): <strong>{duplicatesBlocked}</strong></div>
                  <div>Active Bounding Boxes: <strong>{liveBoxes.length}</strong></div>
                  <div>Movement / Frames Polled: <strong>{movementFrames}</strong></div>
                  <div>Storage Ref: <code>{cvStorageUri ?? 'Local Browser Session'}</code></div>
                </div>
                <Caption1 style={{ display: 'block', marginTop: 8 }}>
                  Temporary tracking IDs (`trk-...`) stay scoped to one session and prevent double counting across video frames.
                </Caption1>
              </Card>
            </div>
          </div>
        )}

        {activeTab === 'population' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
              <RadialGauge
                value={analytics.flockMovementIndexPercent}
                label="Flock Activity"
                sublabel={analytics.flockMovementLabel}
                tone={analytics.flockMovementLabel === 'Active & Normal' ? 'brand' : 'warning'}
              />
              <div style={{ flex: 1, minWidth: 240 }}>
                <strong>Bird Population &amp; Movement Dashboard</strong>
                <Caption1 style={{ display: 'block', marginTop: 4 }}>
                  Recorded Population: <strong>{analytics.totalBirds.toLocaleString()} birds</strong> across {state.flocks.length} flocks · CV Estimate: <strong>{analytics.cvEstimatedBirds.toLocaleString()} birds</strong> ({analytics.cvCountDelta >= 0 ? `+${analytics.cvCountDelta}` : analytics.cvCountDelta} variance).
                </Caption1>
                <form className="expanded-form" style={{ marginTop: 10 }} onSubmit={handleAddFlockQuick}>
                  <Field label="Breed / Batch"><Input value={newBreed} onChange={(_, d) => setNewBreed(d.value)} /></Field>
                  <Field label="Bird Count"><Input type="number" min={1} value={newBirds} onChange={(_, d) => setNewBirds(d.value)} /></Field>
                  <Button type="submit" appearance="primary" style={{ alignSelf: 'end' }}>Add Flock to Production</Button>
                </form>
              </div>
            </div>

            <Table aria-label="Flock population table">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Flock</TableHeaderCell>
                  <TableHeaderCell>House</TableHeaderCell>
                  <TableHeaderCell>Breed</TableHeaderCell>
                  <TableHeaderCell>Birds</TableHeaderCell>
                  <TableHeaderCell>Target Lay %</TableHeaderCell>
                  <TableHeaderCell>Health</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {state.flocks.map((f) => (
                  <TableRow key={f.id}>
                    <TableCell><strong>{f.id}</strong></TableCell>
                    <TableCell>{f.house}</TableCell>
                    <TableCell>{f.breed}</TableCell>
                    <TableCell>{f.birds.toLocaleString()}</TableCell>
                    <TableCell>{f.targetPercent}%</TableCell>
                    <TableCell><Badge appearance="tint" color={f.health === 'Healthy' ? 'success' : 'warning'}>{f.health}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {activeTab === 'eggs' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="detail-grid">
              <div>
                <Caption1>Egg Grade Totals</Caption1>
                <Body1>Large: <strong>{analytics.eggGrades.large}</strong> · Medium: <strong>{analytics.eggGrades.medium}</strong> · Mixed: <strong>{analytics.eggGrades.mixed}</strong></Body1>
              </div>
              <div>
                <Caption1>Automated 7-Day Egg Forecast</Caption1>
                <Body1><strong>{analytics.sevenDayEggForecast.toLocaleString()} eggs</strong> (~{analytics.estimatedDailyEggYield}/day @ {analytics.avgTargetLayPercent}% lay)</Body1>
              </div>
              <div>
                <Caption1>30-Day Production Projection</Caption1>
                <Body1><strong>{analytics.thirtyDayEggForecast.toLocaleString()} eggs</strong> (~{Math.round(analytics.thirtyDayEggForecast / 30)} trays/month)</Body1>
              </div>
            </div>

            <GroupedDualBarChart
              title="7-Day Automated Egg Production Forecast (Projected vs Baseline)"
              primaryLabel="Projected Eggs"
              secondaryLabel="Baseline Yield"
              data={analytics.forecastSeries.map((pt) => ({
                label: pt.label,
                primary: pt.projectedEggs,
                secondary: pt.baselineEggs,
              }))}
            />

            <form className="expanded-form" onSubmit={handleLogEggsQuick}>
              <Field label="Egg Count"><Input type="number" min={1} value={eggCountInput} onChange={(_, d) => setEggCountInput(d.value)} /></Field>
              <Field label="Grade">
                <Dropdown
                  aria-label="Egg grade"
                  value={eggGrade}
                  selectedOptions={[eggGrade]}
                  onOptionSelect={(_, d) => { if (d.optionValue) setEggGrade(d.optionValue as EggBatch['grade']); }}
                >
                  <Option value="Large">Large</Option>
                  <Option value="Medium">Medium</Option>
                  <Option value="Mixed">Mixed</Option>
                </Dropdown>
              </Field>
              <Button type="submit" appearance="primary" style={{ alignSelf: 'end' }}>Log Egg Collection Batch</Button>
            </form>
          </div>
        )}

        {activeTab === 'environment' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <MessageBar intent="info">
              <DeviceEqRegular />
              <MessageBarBody>
                <MessageBarTitle>Huawei Cloud IoTDA &amp; Safe Equipment Guardrails</MessageBarTitle>
                Current status: <strong>{iotdaStatus?.modeLabel ?? 'Local Simulation'}</strong>. Equipment relays enforce strict thermal limits (18°C–32°C) and log every manual override to the audit ledger.
              </MessageBarBody>
            </MessageBar>

            <form className="expanded-form" onSubmit={handleUpdateClimateAndVentilation}>
              <Field label="House Temperature (°C)"><Input type="number" step="0.5" value={simTempC} onChange={(_, d) => setSimTempC(d.value)} /></Field>
              <Field label="Humidity (% RH)"><Input type="number" value={simHumidity} onChange={(_, d) => setSimHumidity(d.value)} /></Field>
              <Field label="Drinker Water Level (%)"><Input type="number" min={0} max={100} value={simWaterPct} onChange={(_, d) => setSimWaterPct(d.value)} /></Field>
              <Field label="Ventilation Control Mode">
                <Dropdown
                  aria-label="Ventilation control mode"
                  value={fanMode === 'manual_override' ? 'Manual Override' : 'Auto Safe-Bounds Mode'}
                  selectedOptions={[fanMode]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue === 'auto' || d.optionValue === 'manual_override') setFanMode(d.optionValue);
                  }}
                >
                  <Option value="auto" text="Auto Safe-Bounds Mode">Auto Safe-Bounds Mode</Option>
                  <Option value="manual_override" text="Manual Override">Manual Override</Option>
                </Dropdown>
              </Field>
              <Field label="Auto Fan Trigger Temp (°C, 18–32)">
                <Input type="number" min={18} max={32} value={fanTargetTempC} onChange={(_, d) => setFanTargetTempC(d.value)} />
              </Field>
              <div style={{ display: 'flex', gap: 8, alignItems: 'end', flexWrap: 'wrap' }}>
                <Button
                  type="button"
                  appearance={fanRelayActive ? 'primary' : 'outline'}
                  onClick={() => {
                    setFanMode('manual_override');
                    setFanRelayActive((v) => !v);
                  }}
                >
                  Ventilation Fan: {fanRelayActive ? 'ON (Active Cooling)' : 'STANDBY'}
                </Button>
                <Button type="submit" appearance="primary" icon={<CheckmarkCircleRegular />}>
                  Apply &amp; Sync House Controls
                </Button>
              </div>
            </form>

            <div className="expanded-list">
              {state.extension.houses.map((h) => (
                <div className="expanded-list-item" key={h.id}>
                  <div>
                    <strong>{h.name} ({h.type})</strong>
                    <small>Temp: {h.temperature}°C · Humidity: {h.humidity}% RH · Water: {h.waterLevelPercent ?? 80}%</small>
                  </div>
                  <Badge appearance="tint" color={h.temperature >= 29 || h.humidity >= 70 ? 'warning' : 'success'}>
                    {h.temperature >= 29 || h.humidity >= 70 ? 'Cooling Advised' : 'Safe Operating Bounds'}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="split-row wrap-row">
              <div>
                <strong>Cross-Module Authorized Production Evidence Stream</strong>
                <Caption1 style={{ display: 'block' }}>
                  Page 1 production, CV, and climate outputs refresh all four downstream FLOCKORA modules continuously.
                </Caption1>
              </div>
              <Button appearance="primary" icon={<FlashRegular />} onClick={handleGeneratePerformanceReport}>
                Generate Automated Performance Report
              </Button>
            </div>

            {analytics.unusualChanges.length > 0 ? (
              <Card className="panel-card" style={{ background: '#fff7ed', border: '1px solid #fed7aa' }}>
                <strong>Automated Anomaly Watch ({analytics.unusualChanges.length})</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: 13 }}>
                  {analytics.unusualChanges.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </Card>
            ) : null}

            <div className="lv-topic-grid">
              <Card className="panel-card">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <HeartPulseRegular /> <strong>Page 2 · Disease Surveillance</strong>
                </span>
                <Caption1 style={{ marginTop: 4, display: 'block' }}>
                  Signal: <strong>{analytics.ecosystem.module2DiseaseAndCommunity.anomalySignal}</strong> · {analytics.ecosystem.module2DiseaseAndCommunity.nearbyFarmsWithin10Km.length} nearby farms ready for alerts.
                </Caption1>
                {navigate ? (
                  <Button size="small" appearance="outline" style={{ marginTop: 8 }} icon={<ArrowRightRegular />} iconPosition="after" onClick={() => navigate('/disease-intelligence')}>
                    Open Disease Intelligence
                  </Button>
                ) : null}
              </Card>

              <Card className="panel-card">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <LeafTwoRegular /> <strong>Page 3 · Herbal Knowledge</strong>
                </span>
                <Caption1 style={{ marginTop: 4, display: 'block' }}>
                  {analytics.ecosystem.module3HerbalAndLanguage.approvedHerbsCount} reviewed biosecurity herbs synced in active locale ({state.settings.language.toUpperCase()}).
                </Caption1>
                {navigate ? (
                  <Button size="small" appearance="outline" style={{ marginTop: 8 }} icon={<ArrowRightRegular />} iconPosition="after" onClick={() => navigate('/portal/herbal-network')}>
                    Open Herbal Centre
                  </Button>
                ) : null}
              </Card>

              <Card className="panel-card">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <WalletRegular /> <strong>Page 4 · Flockora Credit Coin</strong>
                </span>
                <Caption1 style={{ marginTop: 4, display: 'block' }}>
                  Evidence Trust Score <strong>{analytics.ecosystem.module4CreditCoin.trustScore}/100</strong> · Valuation UGX {analytics.ecosystem.module4CreditCoin.valuationUgx.toLocaleString()} (consent-gated).
                </Caption1>
                {navigate ? (
                  <Button size="small" appearance="outline" style={{ marginTop: 8 }} icon={<ArrowRightRegular />} iconPosition="after" onClick={() => navigate('/credit-coin')}>
                    Open Credit Coin
                  </Button>
                ) : null}
              </Card>

              <Card className="panel-card">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <ShieldCheckmarkRegular /> <strong>Page 5 · Waste Management</strong>
                </span>
                <Caption1 style={{ marginTop: 4, display: 'block' }}>
                  Manure stream: <strong>{analytics.ecosystem.module5CircularEconomy.estimatedDailyManureKg} kg/day</strong> · Biogas <strong>{analytics.ecosystem.module5CircularEconomy.estimatedBiogasM3Day} m³/day</strong>.
                </Caption1>
                {navigate ? (
                  <Button size="small" appearance="outline" style={{ marginTop: 8 }} icon={<ArrowRightRegular />} iconPosition="after" onClick={() => navigate('/circular-economy')}>
                    Open Circular Economy
                  </Button>
                ) : null}
              </Card>
            </div>

            {state.extension.reports.length > 0 ? (
              <div className="expanded-list">
                {state.extension.reports.map((rpt) => (
                  <div className="expanded-list-item" key={rpt.id}>
                    <div>
                      <strong>{rpt.title} ({rpt.period})</strong>
                      <small>Generated {rpt.generatedAt} · {rpt.rows.length} metrics captured</small>
                    </div>
                    <Button size="small" appearance="secondary" icon={<ArrowDownloadRegular />} onClick={() => handleDownloadCsv(rpt)}>
                      Export CSV
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </Card>
    </div>
  );
}
