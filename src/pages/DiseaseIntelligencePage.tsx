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
import { useMemo, useState, type FormEvent } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import type {
  DiseaseReport,
  DiseaseReportStatus,
  DiseaseSymptomCategory,
} from '../api/types';
import {
  PREVENTIVE_GUIDANCE_BY_SYMPTOM,
  SEED_DISEASE_REPORTS,
  SYMPTOM_CATEGORY_LABELS,
  computeFarmDiseaseRisk,
} from '../disease/diseaseSeed';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { compassBearing, haversineKm } from '../geo/geoUtils';
import { useOptionalAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { currentTimeLabel, makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { FormError, HeroPanel, PageTitle, SectionHeading } from '../components/PagePrimitives';

type DiseaseTab = 'regional' | 'own_farm' | 'preventive';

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

  const regionalReports = visibleReports.filter((r) => r.scope === 'regional_shared');
  const ownFarmReports = visibleReports.filter((r) => r.scope === 'own_farm');
  const riskSummary = useMemo(
    () => computeFarmDiseaseRisk(state, allReports, farmOriginLat, farmOriginLng),
    [state, allReports, farmOriginLat, farmOriginLng],
  );

  const [activeTab, setActiveTab] = useState<DiseaseTab>('regional');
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

      {/* Detailed Tabs: Regional Shared Reports vs Own-Farm Multi-Modal Observations */}
      <Card className="panel-card">
        <TabList
          selectedValue={activeTab}
          onTabSelect={(_, d) => setActiveTab(d.value as DiseaseTab)}
        >
          <Tab value="regional" icon={<GlobeLocationRegular />}>
            Regional Shared Alerts <Badge appearance="tint">{regionalReports.length}</Badge>
          </Tab>
          <Tab value="own_farm" icon={<BuildingRegular />}>
            Own-Farm Signals &amp; Sensors <Badge appearance="tint">{ownFarmReports.length}</Badge>
          </Tab>
          <Tab value="preventive" icon={<ShieldCheckmarkRegular />}>
            Symptom Preventive Guide
          </Tab>
        </TabList>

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
                    <Caption1>MindSpore Audio Stress Classifier</Caption1>
                    <Body1>{mindsporeStatus ? `${mindsporeStatus.endpointHint}` : 'Awaiting MindSpore audio weight deployment'}</Body1>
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
