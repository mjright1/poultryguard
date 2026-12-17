import {
  Badge,
  Body1,
  Button,
  Card,
  Caption1,
  Checkbox,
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
  Textarea,
} from '@fluentui/react-components';
import {
  AddRegular,
  BuildingRegular,
  CameraRegular,
  CheckmarkRegular,
  DismissRegular,
  GlobeLocationRegular,
  HeartPulseRegular,
  LockClosedRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
  WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useInRouterContext, useLocation, useNavigate } from 'react-router-dom';
import type {
  DiseaseReport,
  DiseaseReportStatus,
  DiseaseSymptomCategory,
} from '../api/types';
import { SEED_COMMUNITY_NOTIFICATIONS } from '../circular/circularSeed';
import { computeEcosystemAutomation, REGIONAL_FARM_NODES } from '../ecosystem/automationEngine';
import { computeSmartProductionAnalytics } from '../production/smartProductionEngine';
import {
  PREVENTIVE_GUIDANCE_BY_SYMPTOM,
  SEED_DISEASE_REPORTS,
  SYMPTOM_CATEGORY_LABELS,
  computeFarmDiseaseRisk,
} from '../disease/diseaseSeed';
import {
  analyzeDiseaseImageWithBackend,
  fetchBackendHealth,
  getApiBaseUrl,
  postBackendDiseaseReport,
  type BackendHealthStatus,
  type DiseaseAnalysisResponse,
} from '../api/backendClient';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { compassBearing, haversineKm } from '../geo/geoUtils';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { useOptionalAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type DiseaseTab = 'regional' | 'community' | 'own_farm' | 'preventive' | 'herbal_centre' | 'history';

function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

const LOCALIZED_OUTBREAK_BANNER: Record<'en' | 'lg' | 'nyn' | 'ttj', { title: string; alertText: string; vetNote: string }> = {
  en: {
    title: 'Suspected vs Confirmed Alert Policy (English)',
    alertText: 'Nearby farm alerts remain Suspected Risk (Unverified) until a licensed Veterinarian verifies clinical/lab samples. Scientific Latin names stay visible beside local herb names.',
    vetNote: 'Never replace vaccination (Newcastle, Gumboro) or veterinary care with unverified herbs.',
  },
  lg: {
    title: 'Obubaka bw’Obulwadde n’Obutonde (Luganda)',
    alertText: 'Okulabula okuva mu baliranwa kusigala nga Kuteeberezebwa (Unverified) okutuusa omusawo w’ebisolo ng’akakasizza. Amannya ga sayansi gasigala ku buli kimera.',
    vetNote: 'Eddagala ly’obutonde eritamanyiddwa teriddira kugema (Newcastle, Gumboro) oba okujjanjaba kw’omusawo.',
  },
  nyn: {
    title: 'Okurabura kw’Endwara n’Ebitondo (Runyankole)',
    alertText: 'Okurabura okuruga aha mirirano nikuguma nk’eky’okuteebereza okuhitsya omushaho w’amatungo ahamize. Amaziina ga sayansi nigagumaho.',
    vetNote: 'Ebibabi bitahamibwe tibirikudira okugema (Newcastle, Gumboro) ninga omushaho w’amatungo.',
  },
  ttj: {
    title: 'Okurabura kw’Endwara n’Emiti ya Bulyo (Rutooro · Fort Portal)',
    alertText: 'Okurabura kw’okuruga ha bariranwa kukusigara kuli kw’okutebereza okuhika omusawo w’ebisoro obwakagumya. Amaziina ga sayansi gagasigaraho.',
    vetNote: 'Emiti etagumizibwe titekereza kugema (Newcastle, Gumboro) oba obujanjabi bw’omusawo.',
  },
};

function statusBadgeProps(status: DiseaseReportStatus): {
  label: string;
  color: 'warning' | 'danger' | 'success' | 'informative';
} {
  if (status === 'lab_confirmed') {
    return { label: 'Lab Confirmed Outbreak', color: 'danger' };
  }
  if (status === 'vet_verified') {
    return { label: 'Veterinary Verified', color: 'danger' };
  }
  if (status === 'cleared_false_alarm') {
    return { label: 'Cleared by Vet', color: 'success' };
  }
  return { label: 'Suspected Risk (Unverified)', color: 'warning' };
}

function warningColor(level: DiseaseReport['warningLevel']): 'danger' | 'warning' | 'informative' | 'success' {
  if (level === 'Critical') return 'danger';
  if (level === 'Elevated' || level === 'Watch') return 'warning';
  return 'success';
}

export function DiseaseIntelligencePage() {
  const { state, dispatch } = useFarm();
  const auth = useOptionalAuth();
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const farmCtx = resolveActiveFarmContext(state);

  const actor = auth?.actor ?? null;
  const roleId = actor?.activeRoleId ?? 'farmer';

  const canViewOwnFarmHealth = auth
    ? (auth.can('view', 'farm_records').allowed || auth.can('view', 'health_records').allowed)
    : true;
  const canReportCase = auth
    ? (auth.can('create', 'health_records').allowed ||
       auth.can('create', 'farm_records').allowed ||
       roleId === 'farmer' ||
       roleId === 'veterinary_professional' ||
       roleId === 'platform_super_admin')
    : true;
  // STRICT RULE: Nearby suspected cases remain suspected risks until verified by a qualified veterinarian (or platform admin)
  const canVerifyCase = auth
    ? (roleId === 'veterinary_professional' ||
       roleId === 'platform_super_admin' ||
       auth.can('approve', 'health_records').allowed)
    : false;

  const farmOriginLat = state.extension.locations[0]?.latitude ?? 0.3691;
  const farmOriginLng = state.extension.locations[0]?.longitude ?? 32.5668;

  const allReports: DiseaseReport[] = useMemo(
    () => state.extension.diseaseReports ?? SEED_DISEASE_REPORTS,
    [state.extension.diseaseReports],
  );

  // Privacy filter: External roles see regional consented reports; farm roles also see own_farm reports
  const visibleReports = useMemo(
    () =>
      allReports.filter(
        (r) => (r.scope === 'regional_shared' && r.consentToShareRegional) || (r.scope === 'own_farm' && canViewOwnFarmHealth),
      ),
    [allReports, canViewOwnFarmHealth],
  );

  const location = inRouter ? useLocation() : null;
  const requestedTab = useMemo<DiseaseTab>(() => {
    const q = new URLSearchParams(location?.search ?? '').get('tab');
    if (q === 'community' || q === 'own_farm' || q === 'preventive' || q === 'herbal_centre' || q === 'history') return q;
    return 'regional';
  }, [location?.search]);
  const [activeTab, setActiveTab] = useState<DiseaseTab>(requestedTab);
  useEffect(() => {
    setActiveTab(requestedTab);
  }, [requestedTab]);
  const [communityRadiusKm, setCommunityRadiusKm] = useState<number>(25);
  const [communityActionNote, setCommunityActionNote] = useState(
    'Suspected biosecurity watch: check footbaths, restrict visitors, and inspect drinker lines pending District Vet exam.',
  );
  const [zoneRadiusFilterKm, setZoneRadiusFilterKm] = useState<number>(25);
  const [herbalSearch, setHerbalSearch] = useState('');
  const [herbalRegionFilter, setHerbalRegionFilter] = useState<'all' | 'Fort Portal' | 'Wakiso' | 'Mukono'>('all');
  const [showResearchPendingHerbs, setShowResearchPendingHerbs] = useState(false);
  const [mediaCheckNote, setMediaCheckNote] = useState<string | null>(null);
  const [mindsporeScreening, setMindsporeScreening] = useState<DiseaseAnalysisResponse | null>(null);
  const [analyzingMedia, setAnalyzingMedia] = useState(false);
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

  const regionalReports = visibleReports.filter(
    (r) =>
      r.scope === 'regional_shared' &&
      (zoneRadiusFilterKm >= 1000 || haversineKm(farmOriginLat, farmOriginLng, r.latitude, r.longitude) <= zoneRadiusFilterKm),
  );
  const ownFarmReports = visibleReports.filter((r) => r.scope === 'own_farm');
  const activeLanguage = state.settings.language;
  const localizedKey: 'en' | 'lg' | 'nyn' | 'ttj' =
    activeLanguage === 'lg' || activeLanguage === 'nyn' || activeLanguage === 'ttj' ? activeLanguage : 'en';
  const localizedBanner = LOCALIZED_OUTBREAK_BANNER[localizedKey];
  const herbalNetwork = state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK;
  const filteredHerbalCentreRecords = useMemo(() => {
    return herbalNetwork.records.filter((rec) => {
      const isApproved = rec.reviewStatus === 'approved_for_educational_publication';
      if (!isApproved && !showResearchPendingHerbs) return false;
      if (herbalRegionFilter !== 'all') {
        const regionText = (rec.availabilityRegion ?? 'Wakiso & Kampala').toLowerCase();
        if (!regionText.includes(herbalRegionFilter.toLowerCase())) return false;
      }
      const q = herbalSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        rec.commonName.toLowerCase().includes(q) ||
        rec.scientificName.toLowerCase().includes(q) ||
        Object.values(rec.localNames).some((n) => n?.toLowerCase().includes(q)) ||
        rec.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [herbalNetwork.records, showResearchPendingHerbs, herbalRegionFilter, herbalSearch]);
  const automation = useMemo(() => computeEcosystemAutomation(state), [state]);
  const prodSignals = useMemo(() => computeSmartProductionAnalytics(state), [state]);
  const communityNotices = state.extension.communityNotifications ?? SEED_COMMUNITY_NOTIFICATIONS;
  const nearbyFarmsFiltered = automation.module2DiseaseAndCommunity.nearbyFarmsWithin10Km.filter(
    (n) => n.distanceKm <= communityRadiusKm,
  );

  const handleBroadcastCommunityNotice = () => {
    if (!canReportCase) return;
    const noticeId = makeRecordId('comm').toUpperCase();
    dispatch({
      type: 'send-community-protection-notice',
      notice: {
        id: noticeId,
        title: `Automated Community Protection Watch · ${farmCtx.activeFarmLocation || 'Uganda Pilot Corridor'}`,
        originDistrict: farmCtx.activeFarmLocation || 'Kampala / Fort Portal Pilot',
        radiusKm: communityRadiusKm,
        notifiedFarmsCount: Math.max(1, nearbyFarmsFiltered.length),
        nearbyFarmsPreview: nearbyFarmsFiltered.map((n) => `${n.farmName} (${n.distanceKm} km)`),
        severity: riskSummary.farmRiskScore >= 60 ? 'High' : 'Elevated',
        verificationStatus: 'Suspected Risk (Unverified)',
        biosecurityAction: communityActionNote.trim(),
        createdAt: `Today · ${currentTimeLabel()}`,
      },
      audit: makeAudit(
        'Community protection notice issued',
        `${noticeId} · ${nearbyFarmsFiltered.length} nearby farms (${communityRadiusKm} km)`,
      ),
    });
    setFeedback(
      `Community Protection advisory ${noticeId} queued to ${Math.max(1, nearbyFarmsFiltered.length)} nearby registered farm(s) within ${communityRadiusKm} km (strictly marked Suspected Risk until Vet confirmed).`,
    );
  };

  const handleGenerateSurveillanceReport = () => {
    const id = makeRecordId('OUTBREAK-RPT').toUpperCase();
    const rows = [
      { metric: 'Farm Early-Warning Score', value: `${riskSummary.farmRiskScore}/100 (${riskSummary.farmRiskBand})` },
      { metric: 'Page 1 Production Activity Index', value: `${prodSignals.flockMovementIndexPercent}% (${prodSignals.flockMovementLabel})` },
      { metric: 'House Climate (Page 1 IoT)', value: `${prodSignals.avgHouseTempC}°C · ${prodSignals.avgHouseHumidity}% RH · Water ${prodSignals.minWaterLevelPercent}%` },
      { metric: 'Nearby Registered Farms At Risk (25 km)', value: String(nearbyFarmsFiltered.length) },
      { metric: 'Suspected Regional Threats (Unverified)', value: String(riskSummary.unverifiedRegionalCount) },
      { metric: 'Vet / Lab Confirmed Zones', value: String(riskSummary.verifiedThreatCount) },
      { metric: 'Community Protection Notifications Sent', value: String(communityNotices.length) },
    ];
    dispatch({
      type: 'update-extension',
      extension: {
        ...state.extension,
        reports: [
          {
            id,
            title: `Outbreak Surveillance & Biosecurity Report · ${farmCtx.activeFarmName}`,
            type: 'Disease Surveillance',
            period: `Risk Radius ${zoneRadiusFilterKm >= 1000 ? 'All Pilot Corridors' : `${zoneRadiusFilterKm} km`}`,
            generatedAt: new Date().toLocaleString(),
            rows,
          },
          ...state.extension.reports,
        ],
      },
      audit: makeAudit('Generated outbreak surveillance report', `${id} · ${nearbyFarmsFiltered.length} nearby farms assessed`),
    });
    setFeedback(`Outbreak Surveillance Report ${id} generated and logged (distinguishing suspected alerts from Vet-verified diagnoses).`);
  };

  const handleDownloadOutbreakCsv = (rpt: (typeof state.extension.reports)[number]) => {
    const esc = (v: string) => `"${v.replace(/"/g, '""').replace(/^[=+\-@]/, "'$&")}"`;
    const csv = ['Metric,Value', ...rpt.rows.map((r) => `${esc(r.metric)},${esc(r.value)}`)].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `${rpt.id.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const riskSummary = useMemo(
    () => computeFarmDiseaseRisk(state, allReports, farmOriginLat, farmOriginLng),
    [state, allReports, farmOriginLat, farmOriginLng],
  );

  const [selectedReportId, setSelectedReportId] = useState<string>(visibleReports[0]?.id ?? 'dis-reg-2');
  const selectedReport =
    visibleReports.find((r) => r.id === selectedReportId) ?? visibleReports[0] ?? null;

  // Report Suspected Case Modal State
  const [reportOpen, setReportOpen] = useState(false);
  const [caseTitle, setCaseTitle] = useState('');
  const [symptomCategory, setSymptomCategory] = useState<DiseaseSymptomCategory>('respiratory_distress');
  const [observedSigns, setObservedSigns] = useState('');
  const [unusualBehavior, setUnusualBehavior] = useState('');
  const [affectedCount, setAffectedCount] = useState('10');
  const [mortalityCount, setMortalityCount] = useState('1');
  const [districtName, setDistrictName] = useState(farmCtx.activeFarmLocation || 'Kampala / Kawempe');
  const [useCvSignal, setUseCvSignal] = useState(false);
  const [useSensorSignal, setUseSensorSignal] = useState(true);
  const [consentShareRegional, setConsentShareRegional] = useState(true);
  const [warningLevel, setWarningLevel] = useState<DiseaseReport['warningLevel']>('Watch');

  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  // GIS Map projection centered with clear spacing around Kawempe / Wakiso
  const spanDeg = 0.14;
  const project = (lat: number, lng: number): { x: number; y: number } => ({
    x: 420 + ((lng - farmOriginLng) / spanDeg) * 520,
    y: 230 - ((lat - farmOriginLat) / spanDeg) * 440,
  });

  const handleSubmitCase = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!caseTitle.trim() || !observedSigns.trim()) {
      setError('Enter a brief case summary and observed clinical signs.');
      return;
    }

    const signals: DiseaseReport['signalSources'] = ['Farm Observation'];
    if (useCvSignal) signals.push('Computer Vision');
    if (useSensorSignal) signals.push('Coop Sensor');

    const newReport: DiseaseReport = {
      id: makeRecordId('dis'),
      title: caseTitle.trim(),
      scope: consentShareRegional ? 'regional_shared' : 'own_farm',
      locationName: consentShareRegional
        ? `${districtName.trim()} (Consented Early-Warning Pin)`
        : `${farmCtx.activeFarmName} · Private House Check`,
      district: districtName.trim() || 'Kampala / Kawempe',
      // Small anonymized spatial offset when sharing community alert publicly
      latitude: consentShareRegional ? farmOriginLat + 0.0085 : farmOriginLat,
      longitude: consentShareRegional ? farmOriginLng + 0.0095 : farmOriginLng,
      symptomCategory,
      observedSigns: observedSigns.trim(),
      unusualBehavior: unusualBehavior.trim() || 'Logged behavior change pending veterinary review.',
      mortalityReported: Math.max(0, Number(mortalityCount) || 0),
      affectedBirds: Math.max(1, Number(affectedCount) || 1),
      signalSources: signals,
      reporterOrg: actor?.organizationName || farmCtx.activeFarmName,
      consentToShareRegional: consentShareRegional,
      // Always enters as suspected_unverified until verified by a Vet!
      verificationStatus: 'suspected_unverified',
      warningLevel,
      radiusKm: consentShareRegional ? 2.5 : 0.5,
      reportedAt: `Today · ${currentTimeLabel()}`,
    };

    dispatch({
      type: 'report-disease-case',
      report: newReport,
      audit: makeAudit(
        'Suspected disease case reported',
        `${newReport.title} (${newReport.symptomCategory} · status: suspected_unverified)`,
      ),
    });
    void postBackendDiseaseReport({
      id: newReport.id,
      title: newReport.title,
      scope: newReport.scope,
      district: newReport.district,
      latitude: newReport.latitude,
      longitude: newReport.longitude,
      symptom_category: newReport.symptomCategory,
      observed_signs: newReport.observedSigns,
      affected_birds: newReport.affectedBirds,
      mortality_reported: newReport.mortalityReported,
      warning_level: newReport.warningLevel,
      consent_shared: newReport.consentToShareRegional,
    });

    setReportOpen(false);
    setCaseTitle('');
    setObservedSigns('');
    setUnusualBehavior('');
    setError('');
    setSelectedReportId(newReport.id);
    setActiveTab(consentShareRegional ? 'regional' : 'own_farm');
    setFeedback(
      consentShareRegional
        ? `Submitted "${newReport.title}" as Suspected Risk (Awaiting Veterinary Verification) and shared anonymized regional warning.`
        : `Logged private on-farm report "${newReport.title}" (not shared regionally).`,
    );
  };

  const handleVetVerification = (report: DiseaseReport, nextStatus: DiseaseReportStatus) => {
    if (!canVerifyCase) return;
    const vetName = actor?.fullName ?? 'Qualified Veterinarian';
    const verifiedAt = `Today · ${currentTimeLabel()}`;
    dispatch({
      type: 'verify-disease-case',
      reportId: report.id,
      status: nextStatus,
      verifiedByVet: vetName,
      verifiedAt,
      audit: makeAudit(
        'Veterinary case verification',
        `${report.id} (${report.title}) -> ${nextStatus} by ${vetName}`,
      ),
    });
    setFeedback(`Updated "${report.title}" status to ${statusBadgeProps(nextStatus).label}.`);
  };

  const handleRequestVetSupport = (report: DiseaseReport) => {
    dispatch({
      type: 'add-audit',
      audit: makeAudit(
        'Veterinary support requested',
        `Requested licensed clinical escalation for "${report.title}" (${report.locationName})`,
      ),
    });
    setFeedback(`Veterinary escalation logged for "${report.title}". Review health consents in FarmTrust or open Veterinary Portal.`);
  };

  const visionSessions = state.extension.visionSessions ?? [];
  const huaweiStatuses = getHuaweiServiceStatuses();
  const iotdaStatus = huaweiStatuses.find((s) => s.id === 'iotda');
  const mindsporeStatus = huaweiStatuses.find((s) => s.id === 'mindspore');

  return (
    <div className="page-stack">
      <HeroPanel
        eyebrow="FARM & REGIONAL BIOSECURITY SURVEILLANCE"
        title="FLOCKORA Disease Intelligence Centre"
        description="Combines own-farm mortality & symptom observations, Computer Vision checks, coop climate sensors, and consented community surveillance to surface early disease threats."
        heroImage="images/server-shield.jpg"
        statusLabel={riskSummary.farmRiskBand}
        statusDetail={`Risk Index ${riskSummary.farmRiskScore}/100 · ${regionalReports.length} Shared Area Alerts`}
        primaryAction={
          canReportCase ? (
            <Button appearance="primary" icon={<AddRegular />} onClick={() => { setReportOpen(true); setError(''); }}>
              Report Suspected Case
            </Button>
          ) : undefined
        }
        secondaryAction={
          navigate ? (
            <Button appearance="secondary" icon={<GlobeLocationRegular />} onClick={() => navigate('/farm-geo')}>
              Open Full Farm Geo Map
            </Button>
          ) : undefined
        }
      />

      <PageTitle
        eyebrow="MULTI-SIGNAL EARLY WARNING"
        title="Disease Surveillance & Preventive Action Centre"
        description="Monitor on-farm warning signs and consented regional alerts from neighboring farms, licensed veterinarians, laboratories, and agricultural institutions."
      />

      <MessageBar intent="warning">
        <WarningRegular />
        <MessageBarBody>
          <MessageBarTitle>Clinical Verification Rule</MessageBarTitle>
          All farm-submitted and neighboring area reports are strictly treated as <strong>Suspected Risks (Unverified)</strong> until confirmed by a qualified Veterinary Professional or accredited laboratory. This workspace supports early biosecurity response and does not diagnose poultry disease autonomously.
        </MessageBarBody>
      </MessageBar>

      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}

      {/* Top 4-Card Multi-Modal Intelligence Summary */}
      <section className="metric-grid" aria-label="Disease Intelligence Signals">
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Farm Early-Warning Score</span>
            <strong className="kpi-stat-value">{canViewOwnFarmHealth ? `${riskSummary.farmRiskScore}/100` : 'Regional'}</strong>
            <span className={`kpi-stat-delta ${riskSummary.farmRiskScore >= 60 ? 'kpi-delta--amber' : 'kpi-delta--green'}`}>
              {riskSummary.farmRiskBand}
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Suspected Regional Alerts</span>
            <strong className="kpi-stat-value">{riskSummary.unverifiedRegionalCount}</strong>
            <span className="kpi-stat-delta kpi-delta--amber">Awaiting Vet Verification</span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Vet / Lab Confirmed Zones</span>
            <strong className="kpi-stat-value">{riskSummary.verifiedThreatCount}</strong>
            <span className="kpi-stat-delta kpi-delta--blue">
              {riskSummary.nearestThreatKm !== null ? `Nearest: ${riskSummary.nearestThreatKm} km` : 'No nearby buffer'}
            </span>
          </div>
        </Card>
        <Card className="kpi-stat-card">
          <div className="kpi-stat-meta">
            <span className="kpi-stat-label">Multi-Modal Inputs</span>
            <strong className="kpi-stat-value">
              {canViewOwnFarmHealth ? `${visionSessions.length} CV · ${riskSummary.openAlertsCount} Alerts` : 'Consented Only'}
            </strong>
            <span className="kpi-stat-delta kpi-delta--muted">
              {iotdaStatus ? iotdaStatus.modeLabel : 'Offline surveillance active'}
            </span>
          </div>
        </Card>
      </section>

      {/* Page 1 Live Production, Movement & IoT Anomaly Feed */}
      <Card className="panel-card" style={{ background: '#f8fafc', border: '1px solid #cbd5e1' }}>
        <div className="split-row wrap-row">
          <div>
            <strong>Connected Page 1 Telemetry · Smart Poultry Production &amp; Climate Signals</strong>
            <Caption1 style={{ display: 'block', marginTop: 2 }}>
              Birds: <strong>{prodSignals.totalBirds.toLocaleString()}</strong> · Flock Movement: <strong>{prodSignals.flockMovementIndexPercent}% ({prodSignals.flockMovementLabel})</strong> · Climate: <strong>{prodSignals.avgHouseTempC}°C / {prodSignals.avgHouseHumidity}% RH</strong> · Page 1 Anomalies: <strong>{prodSignals.unusualChanges.length}</strong>
            </Caption1>
          </div>
          {navigate ? (
            <Button size="small" appearance="outline" onClick={() => navigate('/smart-production')}>
              Inspect Page 1 Telemetry →
            </Button>
          ) : null}
        </div>
      </Card>

      {/* Main Split Map + Threat Intelligence & Preventive Action Workspace */}
      <section className="fg-shell" aria-label="Disease Alert & Surveillance Map">
        <header className="fg-topbar">
          <div className="fg-topbar-brand">
            <HeartPulseRegular fontSize={20} style={{ color: '#f87171' }} />
            <div>
              <strong style={{ display: 'block', fontSize: 15 }}>
                Regional &amp; Farm Health Surveillance Map
              </strong>
              <Caption1 style={{ color: '#cbd5e1' }}>
                Click any marker to view warning levels, veterinary verification state, and biosecurity preventive actions
              </Caption1>
            </div>
          </div>
          <div className="fg-topbar-actions">
            {canReportCase && (
              <Button size="small" appearance="primary" icon={<AddRegular />} onClick={() => { setReportOpen(true); setError(''); }}>
                Report Suspected Case
              </Button>
            )}
            {navigate && (
              <Button size="small" appearance="secondary" onClick={() => navigate('/portal/veterinary')}>
                Veterinary Portal
              </Button>
            )}
          </div>
        </header>

        <div className="fg-workbench">
          <div className="fg-canvas-stage">
            <div className="fg-floating-left">
              <div className="fg-float-card">
                <strong style={{ fontSize: 13 }}>Alert Legend</strong>
                <div style={{ display: 'grid', gap: 5, fontSize: 12 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="fg-swatch" style={{ background: '#22c55e' }} />
                    <span>Authorized Farm &amp; Houses</span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="fg-swatch" style={{ background: '#f59e0b' }} />
                    <span>Suspected Risk (Unverified)</span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="fg-swatch" style={{ background: '#ef4444' }} />
                    <span>Vet / Lab Confirmed Threat</span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="fg-swatch" style={{ background: '#10b981' }} />
                    <span>Cleared by Vet</span>
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span className="fg-swatch" style={{ background: '#38bdf8' }} />
                    <span>Nearby Registered Farms</span>
                  </span>
                </div>
              </div>
            </div>

            <svg viewBox="0 0 800 460" className="fg-vector-svg" style={{ height: 460 }} role="img" aria-label="Disease Surveillance Map Canvas">
              {[100, 200, 300, 400, 500, 600, 700].map((gx) => (
                <line key={`dgx-${gx}`} x1={gx} y1={0} x2={gx} y2={460} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
              ))}
              {[80, 160, 240, 320, 400].map((gy) => (
                <line key={`dgy-${gy}`} x1={0} y1={gy} x2={800} y2={gy} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
              ))}

              {/* Active Farm Center Marker */}
              {canViewOwnFarmHealth && (() => {
                const farmPt = project(farmOriginLat, farmOriginLng);
                return (
                  <g>
                    <circle cx={farmPt.x} cy={farmPt.y} r={14} fill="rgba(34,197,94,0.28)" stroke="#4ade80" strokeWidth={2} />
                    <circle cx={farmPt.x} cy={farmPt.y} r={7} fill="#22c55e" stroke="#ffffff" strokeWidth={2} />
                    <text
                      x={farmPt.x + 16}
                      y={farmPt.y + 4}
                      textAnchor="start"
                      fill="#bbf7d0"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {farmCtx.activeFarmName} (Your Farm)
                    </text>
                  </g>
                );
              })()}

              {/* Nearby Registered Poultry Farm Markers */}
              {REGIONAL_FARM_NODES.map((node) => {
                const npt = project(node.latitude, node.longitude);
                const nx = Math.max(280, Math.min(735, npt.x));
                const ny = Math.max(40, Math.min(420, npt.y));
                return (
                  <g key={node.id}>
                    <circle cx={nx} cy={ny} r={5.5} fill="#38bdf8" stroke="#0f172a" strokeWidth={1.5} />
                    <text x={nx + 8} y={ny + 3} fill="#bae6fd" fontSize="9.5" fontWeight="600">
                      {node.farmName} ({node.birdCapacity})
                    </text>
                  </g>
                );
              })}

              {/* Disease Report Markers & Risk Buffers */}
              {visibleReports.map((rep) => {
                const pt = project(rep.latitude, rep.longitude);
                const radPx = Math.max(20, Math.min(125, (rep.radiusKm / 111 / spanDeg) * 520));
                const isConfirmed = rep.verificationStatus === 'vet_verified' || rep.verificationStatus === 'lab_confirmed';
                const isCleared = rep.verificationStatus === 'cleared_false_alarm';
                const stroke = isCleared ? '#10b981' : isConfirmed ? '#ef4444' : '#f59e0b';
                const fill = isCleared
                  ? 'rgba(16, 185, 129, 0.16)'
                  : isConfirmed
                    ? 'rgba(239, 68, 68, 0.25)'
                    : 'rgba(245, 158, 11, 0.22)';
                const isSelected = selectedReport?.id === rep.id;
                const clampedX = Math.max(290, Math.min(735, pt.x));
                const dy = rep.scope === 'own_farm' ? -18 : rep.latitude < farmOriginLat ? 24 : 18;
                const textAnchor =
                  clampedX > 620 ? 'end' : clampedX < 360 ? 'start' : 'middle';

                return (
                  <g key={rep.id} style={{ cursor: 'pointer' }} onClick={() => setSelectedReportId(rep.id)}>
                    <circle
                      cx={clampedX}
                      cy={Math.max(40, Math.min(410, pt.y))}
                      r={radPx}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={isSelected ? 3 : 1.5}
                      strokeDasharray={isConfirmed ? undefined : '5 4'}
                    />
                    <circle
                      cx={clampedX}
                      cy={Math.max(40, Math.min(410, pt.y))}
                      r={isSelected ? 9 : 7}
                      fill={stroke}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                    <text
                      x={clampedX}
                      y={Math.max(24, Math.min(430, pt.y + dy))}
                      textAnchor={textAnchor}
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="700"
                    >
                      {rep.district}: {rep.warningLevel}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Right Panel: Selected Threat Details, Vet Verification & Preventive Checklist */}
          <aside className="fg-layers-panel" aria-label="Selected Threat & Preventive Actions" style={{ width: '100%' }}>
            {selectedReport ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="split-row wrap-row">
                  <Badge appearance="filled" color={statusBadgeProps(selectedReport.verificationStatus).color}>
                    {statusBadgeProps(selectedReport.verificationStatus).label}
                  </Badge>
                  <Badge appearance="outline">{selectedReport.warningLevel} Alert</Badge>
                </div>

                <strong>{selectedReport.title}</strong>
                <Caption1>
                  {selectedReport.locationName} ·{' '}
                  {haversineKm(farmOriginLat, farmOriginLng, selectedReport.latitude, selectedReport.longitude)} km{' '}
                  {compassBearing(farmOriginLat, farmOriginLng, selectedReport.latitude, selectedReport.longitude)} of farm
                </Caption1>

                <Body1 style={{ fontSize: 13 }}>{selectedReport.observedSigns}</Body1>
                <Caption1><strong>Behavior:</strong> {selectedReport.unusualBehavior}</Caption1>
                <Caption1>
                  <strong>Affected / Mortality:</strong> {selectedReport.affectedBirds} birds · {selectedReport.mortalityReported} deaths
                </Caption1>
                <Caption1>
                  <strong>Signals:</strong> {selectedReport.signalSources.join(', ')}
                </Caption1>
                {selectedReport.verifiedByVet && (
                  <Caption1 style={{ color: '#b91c1c' }}>
                    Verified by {selectedReport.verifiedByVet} ({selectedReport.verifiedAt})
                  </Caption1>
                )}

                <Card className="panel-card" style={{ background: '#ffffff', padding: 10 }}>
                  <strong style={{ fontSize: 12, display: 'block', marginBottom: 4 }}>
                    Recommended Preventive Actions
                  </strong>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 12, display: 'grid', gap: 4 }}>
                    {PREVENTIVE_GUIDANCE_BY_SYMPTOM[selectedReport.symptomCategory].map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </Card>

                <div style={{ display: 'grid', gap: 6 }}>
                  <Button
                    size="small"
                    appearance="primary"
                    icon={<HeartPulseRegular />}
                    onClick={() => handleRequestVetSupport(selectedReport)}
                  >
                    Request Veterinary Support
                  </Button>
                  {navigate ? (
                    <Button
                      size="small"
                      appearance="secondary"
                      onClick={() => navigate('/credit-coin?tab=request&emergency=disease_outbreak')}
                    >
                      Emergency Biosecurity Credit (FCC)
                    </Button>
                  ) : null}

                  {canVerifyCase && selectedReport.verificationStatus === 'suspected_unverified' && (
                    <div className="inline-actions" style={{ flexWrap: 'wrap' }}>
                      <Button
                        size="small"
                        appearance="secondary"
                        icon={<CheckmarkRegular />}
                        onClick={() => handleVetVerification(selectedReport, 'vet_verified')}
                      >
                        Verify Threat (Vet)
                      </Button>
                      <Button
                        size="small"
                        appearance="outline"
                        icon={<DismissRegular />}
                        onClick={() => handleVetVerification(selectedReport, 'cleared_false_alarm')}
                      >
                        Clear Risk
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <Caption1>Select any marker on the surveillance map to inspect preventive guidance.</Caption1>
            )}
          </aside>
        </div>
      </section>

      {/* Localized Biosecurity & Herbal Truthfulness Notice reacting to active language */}
      <MessageBar intent="info">
        <ShieldCheckmarkRegular />
        <MessageBarBody>
          <MessageBarTitle>{localizedBanner.title}</MessageBarTitle>
          {localizedBanner.alertText} — <strong>{localizedBanner.vetNote}</strong>
        </MessageBarBody>
      </MessageBar>

      {/* Detailed Tabs: Regional Shared Reports vs Own-Farm vs Preventive vs Local Herbal Research Centre */}
      <Card className="panel-card">
        <div className="split-row wrap-row" style={{ marginBottom: 8 }}>
          <TabList
            selectedValue={activeTab}
            onTabSelect={(_, d) => setActiveTab(d.value as DiseaseTab)}
            style={{ flexWrap: 'wrap', gap: 4 }}
          >
            <Tab value="regional" icon={<GlobeLocationRegular />}>
              Regional Shared Alerts <Badge appearance="tint">{regionalReports.length}</Badge>
            </Tab>
            <Tab value="community" icon={<ShieldCheckmarkRegular />}>
              Community Protection <Badge appearance="tint" color="warning">{communityNotices.length}</Badge>
            </Tab>
            <Tab value="own_farm" icon={<BuildingRegular />}>
              Own-Farm Signals &amp; Sensors <Badge appearance="tint">{ownFarmReports.length}</Badge>
            </Tab>
            <Tab value="herbal_centre" icon={<HeartPulseRegular />}>
              Local Herbal Solutions &amp; Research <Badge appearance="tint" color="success">{filteredHerbalCentreRecords.length}</Badge>
            </Tab>
            <Tab value="preventive" icon={<ShieldCheckmarkRegular />}>
              Symptom Preventive Guide
            </Tab>
            <Tab value="history" icon={<BuildingRegular />}>
              Disease History &amp; Reports <Badge appearance="tint">{allReports.length}</Badge>
            </Tab>
          </TabList>

          {activeTab === 'regional' ? (
            <Field label="Configurable Risk Zone Radius" style={{ minWidth: 200 }}>
              <Dropdown
                aria-label="Risk zone radius km"
                value={zoneRadiusFilterKm >= 1000 ? 'All Pilot Corridors (Incl. Fort Portal)' : `Within ${zoneRadiusFilterKm} km`}
                selectedOptions={[String(zoneRadiusFilterKm)]}
                onOptionSelect={(_, d) => {
                  if (d.optionValue) setZoneRadiusFilterKm(Number(d.optionValue));
                }}
              >
                <Option value="5" text="Within 5 km">Within 5 km (Immediate Perimeter)</Option>
                <Option value="25" text="Within 25 km">Within 25 km (District Radius)</Option>
                <Option value="1000" text="All Pilot Corridors (Incl. Fort Portal)">All Pilot Corridors (Incl. Fort Portal)</Option>
              </Dropdown>
            </Field>
          ) : null}
        </div>

        {activeTab === 'regional' && (
          <div className="fc-table-wrap" style={{ marginTop: 14 }}>
            <Table aria-label="Consented regional disease alerts">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Reported Threat &amp; Symptom</TableHeaderCell>
                  <TableHeaderCell>Source / Institution</TableHeaderCell>
                  <TableHeaderCell>Distance</TableHeaderCell>
                  <TableHeaderCell>Warning Level</TableHeaderCell>
                  <TableHeaderCell>Verification Status</TableHeaderCell>
                  <TableHeaderCell>Actions</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {regionalReports.map((rep) => {
                  const badge = statusBadgeProps(rep.verificationStatus);
                  const dist = haversineKm(farmOriginLat, farmOriginLng, rep.latitude, rep.longitude);
                  const brg = compassBearing(farmOriginLat, farmOriginLng, rep.latitude, rep.longitude);
                  return (
                    <TableRow key={rep.id}>
                      <TableCell>
                        <strong>{rep.title}</strong>
                        <Caption1 style={{ display: 'block' }}>{SYMPTOM_CATEGORY_LABELS[rep.symptomCategory]}</Caption1>
                      </TableCell>
                      <TableCell>
                        <Caption1 style={{ display: 'block' }}>{rep.reporterOrg}</Caption1>
                        <Caption1 style={{ display: 'block' }}>{rep.reportedAt}</Caption1>
                      </TableCell>
                      <TableCell><strong>{dist} km {brg}</strong></TableCell>
                      <TableCell><Badge appearance="tint" color={warningColor(rep.warningLevel)}>{rep.warningLevel}</Badge></TableCell>
                      <TableCell>
                        <Badge appearance="filled" color={badge.color} style={{ whiteSpace: 'nowrap' }}>
                          {badge.label}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Button size="small" appearance="outline" onClick={() => setSelectedReportId(rep.id)}>
                          Inspect Actions
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}

        {activeTab === 'community' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <MessageBar intent="info">
              <ShieldCheckmarkRegular />
              <MessageBarBody>
                <MessageBarTitle>
                  Automated AI Pattern Check &amp; Community Protection · {automation.module2DiseaseAndCommunity.anomalySignal}
                </MessageBarTitle>
                {automation.module2DiseaseAndCommunity.anomalyReason} {automation.module2DiseaseAndCommunity.suspicionNotice}
              </MessageBarBody>
            </MessageBar>

            <Card className="panel-card" style={{ background: '#f8fbf9', border: '1px solid #cce3d3' }}>
              <div className="split-row wrap-row">
                <div>
                  <strong>Notify Nearby Registered Poultry Farms &amp; Authorized Vets ({nearbyFarmsFiltered.length} farms within {communityRadiusKm} km)</strong>
                  <Caption1 style={{ display: 'block', marginTop: 2 }}>
                    Nearby farms: {nearbyFarmsFiltered.map((n) => `${n.farmName} (${n.distanceKm} km)`).join(' · ') || 'Adjust radius to include pilot corridors'}
                  </Caption1>
                  <Caption1 style={{ display: 'block', marginTop: 2, color: '#166534' }}>
                    Authorized Veterinary Recipients Queued: Dr. Sarah Kigozi (UG-VET-0442) · District Vet Extension Desk
                  </Caption1>
                </div>
                <Dropdown
                  aria-label="Community protection radius"
                  value={`Notify within ${communityRadiusKm} km`}
                  selectedOptions={[String(communityRadiusKm)]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setCommunityRadiusKm(Number(d.optionValue));
                  }}
                >
                  <Option value="5" text="Notify within 5 km">5 km Immediate Perimeter</Option>
                  <Option value="15" text="Notify within 15 km">15 km Sub-County Ring</Option>
                  <Option value="25" text="Notify within 25 km">25 km District Corridor</Option>
                </Dropdown>
              </div>
              <Field label="Biosecurity Notification Advisory" style={{ marginTop: 10 }}>
                <Input value={communityActionNote} onChange={(_, d) => setCommunityActionNote(d.value)} />
              </Field>
              <div className="hero-actions" style={{ marginTop: 10 }}>
                <Button appearance="primary" onClick={handleBroadcastCommunityNotice} disabled={!canReportCase}>
                  Send Community Protection Notification
                </Button>
              </div>
            </Card>

            <div className="expanded-list">
              {communityNotices.map((notice) => (
                <div className="expanded-list-item" key={notice.id}>
                  <div>
                    <strong>{notice.title}</strong>
                    <small>
                      {notice.originDistrict} · {notice.notifiedFarmsCount} farm(s) within {notice.radiusKm} km · {notice.createdAt}
                    </small>
                    <small style={{ display: 'block', marginTop: 2 }}>{notice.biosecurityAction}</small>
                  </div>
                  <Badge appearance="tint" color={notice.verificationStatus === 'Vet Verified' ? 'success' : 'warning'}>
                    {notice.verificationStatus}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'own_farm' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            {!canViewOwnFarmHealth ? (
              <MessageBar intent="warning">
                <LockClosedRegular />
                <MessageBarBody>
                  Own-farm clinical, Computer Vision, and sensor health signals are restricted to authorized farmers, farm staff, and consented veterinarians.
                </MessageBarBody>
              </MessageBar>
            ) : (
              <>
                <div className="detail-grid">
                  <div>
                    <Caption1>House Climate Sensors ({iotdaStatus?.modeLabel ?? 'Offline Fallback'})</Caption1>
                    <Body1>
                      {riskSummary.highHumidityHousesCount} house(s) flagged with elevated humidity (&ge;72%); check ventilation curtains.
                    </Body1>
                  </div>
                  <div>
                    <Caption1>Computer Vision Center Signals</Caption1>
                    <Body1>
                      {visionSessions.length} session(s) analyzed · {riskSummary.flaggedFlocksCount} flock(s) marked for health review.
                    </Body1>
                  </div>
                  <div>
                    <Caption1>Huawei MindSpore AI Backend</Caption1>
                    <Body1>
                      {backendHealth?.reachable && backendHealth.mindspore
                        ? `Live: MindSpore ${backendHealth.mindspore.mindspore_version} (${backendHealth.obs_mode === 'huawei_obs' ? 'OBS' : 'Local Uploads'} · ${backendHealth.database_engine})`
                        : (mindsporeStatus ? `${mindsporeStatus.endpointHint}` : 'Offline / configure VITE_API_URL for live MindSpore')}
                    </Body1>
                  </div>
                  <div>
                    <Caption1>Quick Modules</Caption1>
                    <div className="inline-actions" style={{ marginTop: 4 }}>
                      {navigate && (
                        <>
                          <Button size="small" appearance="outline" icon={<CameraRegular />} onClick={() => navigate('/portal/vision')}>
                            Computer Vision
                          </Button>
                          <Button size="small" appearance="outline" icon={<WeatherSunnyRegular />} onClick={() => navigate('/sensors')}>
                            Sensors
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <Card className="panel-card" style={{ background: '#f8fbf9', border: '1px solid #cce3d3' }}>
                  <div className="split-row wrap-row">
                    <div>
                      <strong>Poultry Image &amp; Video Symptom Pre-Screen (Local Check)</strong>
                      <Caption1 style={{ display: 'block' }}>
                        Upload bird posture, eye, or dropping photos/videos to prepare a structured veterinary escalation (automated avian pathology awaits ModelArts weights).
                      </Caption1>
                    </div>
                    <input
                      type="file"
                      accept="image/*,video/*"
                      aria-label="Upload poultry symptom photo or video"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setMediaCheckNote(`Attached "${f.name}" (${Math.max(1, Math.round(f.size / 1024))} KB) — staged for veterinarian review; no automated clinical diagnosis is claimed offline.`);
                        if (getApiBaseUrl() && f.type.startsWith('image/')) {
                          setAnalyzingMedia(true);
                          const result = await analyzeDiseaseImageWithBackend(f, {
                            farmId: farmCtx.activeFarmId,
                            farmName: farmCtx.activeFarmName,
                            district: farmCtx.activeFarmLocation || 'Kampala / Kawempe',
                            latitude: farmOriginLat,
                            longitude: farmOriginLng,
                            preferredLanguage: activeLanguage,
                          });
                          setAnalyzingMedia(false);
                          if (result) {
                            setMindsporeScreening(result);
                          }
                        }
                      }}
                    />
                  </div>
                  {mediaCheckNote ? <Caption1 style={{ marginTop: 6, color: '#14532d', fontWeight: 600 }}>{mediaCheckNote}</Caption1> : null}
                  {analyzingMedia ? <Caption1 style={{ marginTop: 4 }}>Running Huawei MindSpore CNN screening &amp; OBS upload…</Caption1> : null}
                  {mindsporeScreening ? (
                    <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: '#ffffff', border: '1px solid #bbf7d0' }}>
                      <div className="split-row wrap-row">
                        <strong>
                          MindSpore Screen: {mindsporeScreening.prediction.predicted_label} ({Math.round(mindsporeScreening.prediction.confidence * 100)}% conf.)
                        </strong>
                        <Badge appearance="tint" color={mindsporeScreening.prediction.predicted_label === 'Healthy' ? 'success' : 'warning'}>
                          {mindsporeScreening.prediction.framework} · {mindsporeScreening.storage.mode === 'huawei_obs' ? 'OBS' : 'Local Uploads'}
                        </Badge>
                      </div>
                      <Caption1 style={{ display: 'block', marginTop: 4 }}>
                        Storage URI: <code>{mindsporeScreening.storage.uri}</code> · Outbreak ID: <code>{mindsporeScreening.outbreak_id}</code>
                      </Caption1>
                      <Caption1 style={{ display: 'block', marginTop: 4 }}>
                        Probabilities: {Object.entries(mindsporeScreening.prediction.probabilities).map(([k, v]) => `${k}: ${Math.round(v * 100)}%`).join(' | ')}
                      </Caption1>
                      {mindsporeScreening.herbal_support.length > 0 ? (
                        <Caption1 style={{ display: 'block', marginTop: 4, color: '#166534' }}>
                          Vetted Herbal Context: {mindsporeScreening.herbal_support.map((h) => `${h.local_name} (${h.scientific_name}) — ${h.documented_use}`).join(' • ')}
                        </Caption1>
                      ) : null}
                    </div>
                  ) : null}
                </Card>

                {ownFarmReports.map((rep) => (
                  <Card key={rep.id} className="panel-card">
                    <div className="split-row wrap-row">
                      <div>
                        <strong>{rep.title}</strong>
                        <Caption1 style={{ display: 'block' }}>
                          {rep.locationName} · {rep.reportedAt} · Signals: {rep.signalSources.join(', ')}
                        </Caption1>
                        <Body1 style={{ marginTop: 4 }}>{rep.observedSigns}</Body1>
                      </div>
                      <Badge appearance="filled" color={statusBadgeProps(rep.verificationStatus).color}>
                        {statusBadgeProps(rep.verificationStatus).label}
                      </Badge>
                    </div>
                  </Card>
                ))}
              </>
            )}
          </div>
        )}

        {activeTab === 'herbal_centre' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <MessageBar intent="warning">
              <WarningRegular />
              <MessageBarBody>
                <MessageBarTitle>Local Herbal Solutions &amp; Research Centre · Scientific Rigor Guardrail</MessageBarTitle>
                Distinguishes scientifically supported educational uses from traditional practices requiring further research. Unverified herbs are never presented as proven cures for Newcastle, Gumboro, or bacterial outbreaks. Scientific Latin names are always preserved.
              </MessageBarBody>
            </MessageBar>

            <div className="filters-row" style={{ alignItems: 'end' }}>
              <Field label="Search herbs, local names, or support area">
                <Input
                  value={herbalSearch}
                  onChange={(_, d) => setHerbalSearch(d.value)}
                  placeholder="e.g. Kigaji, Neem, Moringa, Fort Portal, biosecurity..."
                />
              </Field>
              <Field label="Location-based discovery">
                <Dropdown
                  aria-label="Filter herbal resources by region"
                  value={
                    herbalRegionFilter === 'all'
                      ? 'All Uganda Pilot Regions'
                      : herbalRegionFilter === 'Fort Portal'
                        ? 'Fort Portal (Kabarole) & Western'
                        : herbalRegionFilter
                  }
                  selectedOptions={[herbalRegionFilter]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) setHerbalRegionFilter(d.optionValue as typeof herbalRegionFilter);
                  }}
                >
                  <Option value="all" text="All Uganda Pilot Regions">All Uganda Pilot Regions</Option>
                  <Option value="Fort Portal" text="Fort Portal (Kabarole) & Western">Fort Portal (Kabarole) &amp; Western Uganda</Option>
                  <Option value="Wakiso" text="Wakiso & Kampala">Wakiso &amp; Kampala</Option>
                  <Option value="Mukono" text="Mukono">Mukono</Option>
                </Dropdown>
              </Field>
              <Checkbox
                checked={showResearchPendingHerbs}
                onChange={(_, d) => setShowResearchPendingHerbs(d.checked === true)}
                label="Include entries requiring further research"
              />
            </div>

            <div className="lv-topic-grid">
              {filteredHerbalCentreRecords.map((rec) => {
                const isScientificSupport =
                  rec.reviewStatus === 'approved_for_educational_publication' &&
                  rec.scientificValidationLevel !== 'traditional_requires_research';
                const localizedLocalName = rec.localNames[localizedKey] || rec.localNames.en || rec.commonName;
                const localizedUse =
                  rec.traditionalReportedUses[localizedKey] || rec.traditionalReportedUses.en || '';
                const localizedSafety =
                  rec.safetyInformation[localizedKey] || rec.safetyInformation.en || '';
                const localizedVet =
                  rec.veterinaryGuidance[localizedKey] || rec.veterinaryGuidance.en || '';

                return (
                  <Card key={rec.id} className="panel-card" style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                      <img
                        src={assetUrl(rec.imageUrl || 'images/card-herbs.jpg')}
                        alt={`${localizedLocalName} (${rec.scientificName})`}
                        style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                      />
                      <div style={{ display: 'grid', gap: 3 }}>
                        <strong>{localizedLocalName}</strong>
                        <Caption1>
                          <em>{rec.scientificName}</em> · {rec.availabilityRegion ?? 'Wakiso & Kampala'}
                        </Caption1>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          <Badge
                            appearance="filled"
                            color={isScientificSupport ? 'success' : 'warning'}
                            style={{ height: 'auto', minHeight: 22, padding: '3px 8px', lineHeight: 1.3, whiteSpace: 'normal', textAlign: 'left' }}
                          >
                            {isScientificSupport
                              ? 'Research-Supported Education Note'
                              : 'Traditional Practice — Requires Further Research'}
                          </Badge>
                          <Badge
                            appearance="tint"
                            color="informative"
                            style={{ height: 'auto', minHeight: 22, padding: '3px 8px', lineHeight: 1.3, whiteSpace: 'normal', textAlign: 'left' }}
                          >
                            {rec.availabilityStatus ?? 'Locally available'}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    <div style={{ fontSize: 13 }}>
                      <strong>Documented Use ({localizedKey.toUpperCase()}): </strong>
                      <span>{localizedUse}</span>
                    </div>
                    <div style={{ fontSize: 12.5, padding: '8px 10px', borderRadius: 8, background: '#fef2f2', color: '#7f1d1d' }}>
                      <strong>Safety Warning: </strong>
                      <span>{localizedSafety}</span>
                    </div>
                    <div style={{ fontSize: 12 }}>
                      <strong>Veterinary Guidance: </strong>
                      <span>{localizedVet}</span>
                    </div>
                    <Caption1>
                      Evidence &amp; Contributors: {rec.contributorName} · {rec.references.join(' | ')}
                    </Caption1>
                  </Card>
                );
              })}
            </div>

            {navigate ? (
              <div className="inline-actions">
                <Button appearance="outline" onClick={() => navigate('/portal/herbal-network')}>
                  Open Full FLOCKORA Herbal Network &amp; Verified Suppliers →
                </Button>
              </div>
            ) : null}
          </div>
        )}

        {activeTab === 'preventive' && (
          <div className="lv-topic-grid" style={{ marginTop: 14 }}>
            {(Object.keys(PREVENTIVE_GUIDANCE_BY_SYMPTOM) as DiseaseSymptomCategory[]).map((cat) => (
              <Card key={cat} className="panel-card">
                <SectionHeading title={SYMPTOM_CATEGORY_LABELS[cat]} icon={<ShieldCheckmarkRegular />} />
                <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6, fontSize: 13 }}>
                  {PREVENTIVE_GUIDANCE_BY_SYMPTOM[cat].map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}

        {activeTab === 'history' && (
          <div className="page-stack" style={{ marginTop: 14 }}>
            <div className="split-row wrap-row">
              <div>
                <strong>Poultry Disease Identification Reference &amp; Outbreak Monitoring Reports</strong>
                <Caption1 style={{ display: 'block' }}>
                  Maintains chronological surveillance history, veterinary verification audit status, and exportable outbreak reports.
                </Caption1>
              </div>
              <Button appearance="primary" onClick={handleGenerateSurveillanceReport}>
                Generate Outbreak Surveillance Report
              </Button>
            </div>

            <div className="lv-topic-grid">
              <Card className="panel-card">
                <strong>Newcastle Disease (Suspected Indicator Profile)</strong>
                <Caption1 style={{ display: 'block', marginTop: 4 }}>
                  Key Signs: Greenish watery droppings, gasping, twisted neck/torticollis, rapid egg drop. Action: Immediate quarantine + Vet swab lab assay + cold-chain Lasota/I-2 audit.
                </Caption1>
              </Card>
              <Card className="panel-card">
                <strong>Coccidiosis / Eimeria (Suspected Indicator Profile)</strong>
                <Caption1 style={{ display: 'block', marginTop: 4 }}>
                  Key Signs: Bloody/mucoid droppings on damp litter, ruffled feathers, feed decline. Action: Dry wet litter + fecal microscopy by licensed Vet before anticoccidial dosing.
                </Caption1>
              </Card>
              <Card className="panel-card">
                <strong>Gumboro / IBD (Suspected Indicator Profile)</strong>
                <Caption1 style={{ display: 'block', marginTop: 4 }}>
                  Key Signs: Grower chick huddling, soiled vent feathers, sudden acute chick loss. Action: Isolate affected brooder pen + Vet post-mortem bursal verification.
                </Caption1>
              </Card>
            </div>

            <div className="expanded-list">
              {allReports.map((rep) => (
                <div className="expanded-list-item" key={`hist-${rep.id}`}>
                  <div>
                    <strong>{rep.title}</strong>
                    <small>{rep.district} · {rep.reportedAt} · Affected: {rep.affectedBirds} · Mortality: {rep.mortalityReported}</small>
                  </div>
                  <Badge appearance="filled" color={statusBadgeProps(rep.verificationStatus).color}>
                    {statusBadgeProps(rep.verificationStatus).label}
                  </Badge>
                </div>
              ))}
            </div>

            {state.extension.reports.filter((r) => r.type === 'Disease Surveillance').map((rpt) => (
              <div className="expanded-list-item" key={rpt.id}>
                <div>
                  <strong>{rpt.title} ({rpt.period})</strong>
                  <small>Generated {rpt.generatedAt} · {rpt.rows.length} surveillance indicators</small>
                </div>
                <Button size="small" appearance="secondary" onClick={() => handleDownloadOutbreakCsv(rpt)}>
                  Export Outbreak CSV
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Report Suspected Disease Case Dialog */}
      <AppDialog
        open={reportOpen}
        title="Report Suspected Poultry Health Case"
        description="Reports always enter as Suspected Risk (Unverified) until confirmed by a qualified veterinarian."
        onClose={() => { setReportOpen(false); setError(''); }}
        actions={<></>}
      >
        <form className="dialog-form" onSubmit={handleSubmitCase}>
          <Field label="Case title / alert headline" required>
            <Input
              value={caseTitle}
              onChange={(_, d) => setCaseTitle(d.value)}
              placeholder="e.g. House 1 morning coughing & wet litter"
            />
          </Field>

          <Field label="Primary symptom category" required>
            <Dropdown
              value={SYMPTOM_CATEGORY_LABELS[symptomCategory]}
              selectedOptions={[symptomCategory]}
              onOptionSelect={(_, d) => {
                if (d.optionValue) setSymptomCategory(d.optionValue as DiseaseSymptomCategory);
              }}
            >
              {(Object.keys(SYMPTOM_CATEGORY_LABELS) as DiseaseSymptomCategory[]).map((cat) => (
                <Option key={cat} value={cat} text={SYMPTOM_CATEGORY_LABELS[cat]}>
                  {SYMPTOM_CATEGORY_LABELS[cat]}
                </Option>
              ))}
            </Dropdown>
          </Field>

          <Field label="Observed symptoms" required>
            <Textarea
              value={observedSigns}
              onChange={(_, d) => setObservedSigns(d.value)}
              placeholder="Describe breathing sounds, droppings appearance, eye swelling, or sudden mortality..."
            />
          </Field>

          <Field label="Unusual bird behavior">
            <Input
              value={unusualBehavior}
              onChange={(_, d) => setUnusualBehavior(d.value)}
              placeholder="e.g. Huddling under heaters, refused feed"
            />
          </Field>

          <div className="filters-row">
            <Field label="Affected birds">
              <Input type="number" min={1} value={affectedCount} onChange={(_, d) => setAffectedCount(d.value)} />
            </Field>
            <Field label="Mortality observed">
              <Input type="number" min={0} value={mortalityCount} onChange={(_, d) => setMortalityCount(d.value)} />
            </Field>
            <Field label="Warning severity">
              <Dropdown
                value={warningLevel}
                selectedOptions={[warningLevel]}
                onOptionSelect={(_, d) => {
                  if (d.optionValue) setWarningLevel(d.optionValue as DiseaseReport['warningLevel']);
                }}
              >
                <Option value="Watch" text="Watch">Watch</Option>
                <Option value="Elevated" text="Elevated">Elevated</Option>
                <Option value="Critical" text="Critical">Critical</Option>
              </Dropdown>
            </Field>
          </div>

          <Field label="District / area">
            <Input value={districtName} onChange={(_, d) => setDistrictName(d.value)} />
          </Field>

          <div style={{ display: 'grid', gap: 6 }}>
            <Checkbox
              checked={useCvSignal}
              onChange={(_, d) => setUseCvSignal(d.checked === true)}
              label="Corroborated with Computer Vision crowding / activity check"
            />
            <Checkbox
              checked={useSensorSignal}
              onChange={(_, d) => setUseSensorSignal(d.checked === true)}
              label="Corroborated with coop temperature / humidity / ammonia log"
            />
            <Checkbox
              checked={consentShareRegional}
              onChange={(_, d) => setConsentShareRegional(d.checked === true)}
              label="Authorize anonymized regional early-warning alert for neighbouring farms & vets"
            />
          </div>

          {error ? <FormError>{error}</FormError> : null}

          <div className="dialog-actions">
            <Button type="button" appearance="secondary" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button type="submit" appearance="primary" icon={<AddRegular />}>Submit Suspected Case</Button>
          </div>
        </form>
      </AppDialog>
    </div>
  );
}
