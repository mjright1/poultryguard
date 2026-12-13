import {
  Badge,
  Body1,
  Button,
  Card,
  CardHeader,
  Caption1,
  Checkbox,
  Dropdown,
  Field,
  Input,
  MessageBar,
  MessageBarBody,
  MessageBarTitle,
  Option,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowClockwiseRegular,
  BuildingRegular,
  CheckmarkRegular,
  CompassNorthwestRegular,
  HeartPulseRegular,
  LayerRegular,
  LocationRegular,
  LockClosedRegular,
  ShieldCheckmarkRegular,
  WarningRegular,
  WifiOffRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useInRouterContext, useNavigate } from 'react-router-dom';
import type {
  DiseaseSurveillanceZone,
  FarmLocation,
  LocationVerificationStatus,
} from '../api/types';
import {
  DEFAULT_KAWEMPE_BOUNDARY,
  DISTRICT_DISTRIBUTION_SEED,
  SEED_NEARBY_SERVICES,
  SEED_SURVEILLANCE_ZONES,
  compassBearing,
  haversineKm,
  loadOfflineGeoSnapshot,
  saveOfflineGeoSnapshot,
  type BasemapMode,
} from '../geo/geoUtils';
import { getHuaweiServiceStatuses } from '../cloud/huaweiAdapters';
import { useOptionalAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { resolveActiveFarmContext } from '../utils/farmContext';
import { makeAudit, makeRecordId } from '../utils/records';
import { AppDialog } from '../components/AppDialog';
import { FormError, SectionHeading } from '../components/PagePrimitives';
import { BarChartVisual } from '../components/VisualCharts';

// Slippy Map helper for Esri World Imagery / OpenStreetMap background tiles around (lat, lng)
function deg2tile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return { x, y };
}

function tileUrl(mode: BasemapMode, zoom: number, x: number, y: number): string {
  if (mode === 'satellite') {
    return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${zoom}/${y}/${x}`;
  }
  return `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
}

export function FarmGeoPage() {
  const { state, dispatch } = useFarm();
  const auth = useOptionalAuth();
  const inRouter = useInRouterContext();
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const navigate = inRouter ? useNavigate() : null;
  const farmCtx = resolveActiveFarmContext(state);

  const actor = auth?.actor ?? null;
  const roleId = actor?.activeRoleId ?? 'farmer';

  // Strict location privacy: Buyers / Developers cannot see private farm & house GPS pins
  const canViewPrivateLocations = auth
    ? (auth.can('view', 'farm_records').allowed ||
       auth.can('view', 'health_records').allowed ||
       auth.can('view', 'government_portal').allowed)
    : true;
  const canEditGeo = auth
    ? (auth.can('edit', 'farm_records').allowed || auth.can('create', 'farm_records').allowed)
    : true;
  const canReportDiseaseZone = auth
    ? (roleId === 'veterinary_professional' ||
       roleId === 'government_officer' ||
       roleId === 'platform_super_admin' ||
       roleId === 'farmer' ||
       roleId === 'farm_manager')
    : true;

  // Merge stored farm locations with default farm boundaries & poultry houses
  const locations: FarmLocation[] = useMemo(
    () =>
      state.extension.locations.map((loc) =>
        loc.id === 'location-farm' && !loc.boundaryPolygon
          ? {
              ...loc,
              verificationStatus: loc.verificationStatus ?? 'registered_verified',
              boundaryPolygon: DEFAULT_KAWEMPE_BOUNDARY,
            }
          : {
              ...loc,
              verificationStatus:
                loc.verificationStatus ??
                (loc.notes.toLowerCase().includes('synthetic')
                  ? 'planning_unverified'
                  : 'registered_verified'),
            },
      ),
    [state.extension.locations],
  );

  const surveillanceZones: DiseaseSurveillanceZone[] = useMemo(
    () => state.extension.surveillanceZones ?? SEED_SURVEILLANCE_ZONES,
    [state.extension.surveillanceZones],
  );

  const [selectedId, setSelectedId] = useState<string>(locations[0]?.id ?? 'location-farm');
  const selected = locations.find((l) => l.id === selectedId) ?? locations[0] ?? null;

  // Basemap & layer controls (default offline_vector if offlineMode true, else satellite/osm ready)
  const [basemap, setBasemap] = useState<BasemapMode>(
    state.settings.offlineMode ? 'offline_vector' : 'satellite',
  );
  const [tileLoadError, setTileLoadError] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(13);
  const [showFarms, setShowFarms] = useState(true);
  const [showHouses, setShowHouses] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showServices, setShowServices] = useState(true);

  // Explicit Geolocation Consent
  const [gpsConsentGranted, setGpsConsentGranted] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('Device GPS permission not yet requested.');
  const [deviceOrigin, setDeviceOrigin] = useState<{ lat: number; lng: number } | null>(null);

  // Editable coordinates form for selected pin
  const [latitude, setLatitude] = useState(String(selected?.latitude ?? '0.3691'));
  const [longitude, setLongitude] = useState(String(selected?.longitude ?? '32.5668'));
  const [radius, setRadius] = useState(String(selected?.radius ?? '250'));
  const [notes, setNotes] = useState(selected?.notes ?? '');

  // Dialogs: Register Pin & Report Disease Early Warning
  const [addLocOpen, setAddLocOpen] = useState(false);
  const [newLocName, setNewLocName] = useState('');
  const [newLocType, setNewLocType] = useState<'Farm' | 'House'>('House');
  const [newLocLat, setNewLocLat] = useState('0.3702');
  const [newLocLng, setNewLocLng] = useState('32.5681');
  const [newLocRadius, setNewLocRadius] = useState('45');
  const [newLocNotes, setNewLocNotes] = useState('');

  const [reportZoneOpen, setReportZoneOpen] = useState(false);
  const [zoneTitle, setZoneTitle] = useState('');
  const [zoneDistrict, setZoneDistrict] = useState('Kampala / Kawempe');
  const [zoneRadiusKm, setZoneRadiusKm] = useState('2.5');
  const [zoneSeverity, setZoneSeverity] = useState<DiseaseSurveillanceZone['severity']>('Watch');
  const [zoneAdvisory, setZoneAdvisory] = useState('');

  // Risk scan & offline geo cache state
  const [riskScanSummary, setRiskScanSummary] = useState<string | null>(null);
  const [offlineCacheSavedAt, setOfflineCacheSavedAt] = useState<string | null>(
    () => loadOfflineGeoSnapshot()?.savedAt ?? null,
  );
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setTileLoadError(false);
  }, [basemap, zoomLevel]);

  const chooseLocation = (id: string) => {
    setSelectedId(id);
    const rec = locations.find((l) => l.id === id);
    if (rec) {
      setLatitude(String(rec.latitude));
      setLongitude(String(rec.longitude));
      setRadius(String(rec.radius));
      setNotes(rec.notes);
    }
  };

  // Geographic viewport centered with visual breathing room to the right of the floating left panel
  const centerLat = selected?.latitude ?? 0.3691;
  const centerLng = selected?.longitude ?? 32.5668;
  const spanDeg = Math.max(0.015, 0.115 * Math.pow(0.75, zoomLevel - 13));

  const project = (lat: number, lng: number): { x: number; y: number } => {
    const x = 490 + ((lng - centerLng) / spanDeg) * 520;
    const y = 265 - ((lat - centerLat) / spanDeg) * 520;
    return { x, y };
  };

  const centerTile = deg2tile(centerLat, centerLng, zoomLevel);
  const showOnlineTiles = !state.settings.offlineMode && basemap !== 'offline_vector' && !tileLoadError;

  const tileGrid = useMemo(() => {
    if (!showOnlineTiles) return [];
    const list: Array<{ x: number; y: number; key: string }> = [];
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        list.push({
          x: centerTile.x + dx,
          y: centerTile.y + dy,
          key: `${zoomLevel}-${centerTile.x + dx}-${centerTile.y + dy}`,
        });
      }
    }
    return list;
  }, [showOnlineTiles, basemap, zoomLevel, centerTile.x, centerTile.y]);

  const captureBrowserGps = () => {
    if (!gpsConsentGranted) {
      setError('Enable Location-Sharing Consent first before requesting browser GPS coordinates.');
      return;
    }
    setError('');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('Geolocation API unavailable on this device — enter verified GPS coordinates manually.');
      return;
    }
    setGpsStatus('Requesting device GPS fix…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setDeviceOrigin({ lat, lng });
        setLatitude(String(lat));
        setLongitude(String(lng));
        setGpsStatus(`Live browser GPS captured (±${Math.round(pos.coords.accuracy)} m accuracy).`);
        setFeedback(`Captured live GPS fix (${lat}, ${lng}). Review and save to update location.`);
      },
      (err) => {
        setGpsStatus(`GPS request declined or unavailable (${err.message}). Using saved coordinates.`);
      },
      { enableHighAccuracy: true, timeout: 6000 },
    );
  };

  const saveSelectedCoordinates = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected || !canEditGeo) return;
    const latNum = Number(latitude);
    const lngNum = Number(longitude);
    const radNum = Number(radius);
    if (Number.isNaN(latNum) || Number.isNaN(lngNum) || latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
      setError('Enter valid WGS84 latitude (-90..90) and longitude (-180..180).');
      return;
    }
    const status: LocationVerificationStatus = deviceOrigin ? 'gps_captured' : 'registered_verified';
    const patch: FarmLocation = {
      ...selected,
      latitude: latNum,
      longitude: lngNum,
      radius: radNum,
      notes: notes.trim(),
      verificationStatus: status,
    };
    dispatch({
      type: 'update-extension',
      extension: {
        ...state.extension,
        locations: state.extension.locations.map((loc) => (loc.id === selected.id ? patch : loc)),
      },
      audit: makeAudit('Farm geo coordinates updated', `${selected.name} -> ${latNum}, ${lngNum} (${status})`),
    });
    setError('');
    setFeedback(`Saved coordinates for ${selected.name} (${latNum.toFixed(4)}, ${lngNum.toFixed(4)}).`);
  };

  const handleAddLocation = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const latNum = Number(newLocLat);
    const lngNum = Number(newLocLng);
    const radNum = Math.max(5, Number(newLocRadius) || 35);
    if (!newLocName.trim() || Number.isNaN(latNum) || Number.isNaN(lngNum)) {
      setError('Provide a location name and valid latitude/longitude.');
      return;
    }
    const newLoc: FarmLocation = {
      id: makeRecordId('loc'),
      name: newLocName.trim(),
      type: newLocType,
      latitude: latNum,
      longitude: lngNum,
      radius: radNum,
      notes: newLocNotes.trim() || 'Mapped poultry structure coordinate.',
      verificationStatus: gpsConsentGranted ? 'gps_captured' : 'planning_unverified',
      farmId: farmCtx.activeFarmId,
      ...(newLocType === 'Farm'
        ? {
            boundaryPolygon: [
              { lat: latNum + 0.0018, lng: lngNum - 0.0018 },
              { lat: latNum + 0.0018, lng: lngNum + 0.0018 },
              { lat: latNum - 0.0018, lng: lngNum + 0.0018 },
              { lat: latNum - 0.0018, lng: lngNum - 0.0018 },
            ],
          }
        : {}),
    };
    dispatch({
      type: 'update-extension',
      extension: {
        ...state.extension,
        locations: [...state.extension.locations, newLoc],
      },
      audit: makeAudit('Mapped geo location added', `${newLoc.name} (${newLoc.type}) at ${latNum}, ${lngNum}`),
    });
    setAddLocOpen(false);
    setNewLocName('');
    setNewLocNotes('');
    setError('');
    setSelectedId(newLoc.id);
    setFeedback(`Added ${newLoc.type} marker "${newLoc.name}" (${latNum.toFixed(4)}, ${lngNum.toFixed(4)}).`);
  };

  const handleReportDiseaseZone = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!zoneTitle.trim() || !zoneAdvisory.trim()) {
      setError('Enter a surveillance zone title and biosecurity advisory.');
      return;
    }
    const newZone: DiseaseSurveillanceZone = {
      id: makeRecordId('zone'),
      title: zoneTitle.trim(),
      district: zoneDistrict.trim() || 'Kampala District',
      centerLat: selected?.latitude ?? 0.3691,
      centerLng: selected?.longitude ?? 32.5668,
      radiusKm: Math.max(0.5, Number(zoneRadiusKm) || 2),
      severity: zoneSeverity,
      signalSource: roleId === 'veterinary_professional' ? 'Veterinary Registry' : 'Farm Mortality / Flock Health',
      reportedAt: new Date().toISOString().slice(0, 10),
      advisory: zoneAdvisory.trim(),
    };
    dispatch({
      type: 'update-extension',
      extension: {
        ...state.extension,
        surveillanceZones: [newZone, ...surveillanceZones],
      },
      audit: makeAudit('Disease surveillance zone reported', `${newZone.title} (${newZone.severity}, ${newZone.radiusKm} km)`),
    });
    setReportZoneOpen(false);
    setZoneTitle('');
    setZoneAdvisory('');
    setError('');
    setFeedback(`Disease early-warning zone "${newZone.title}" published on Geo Surveillance layer.`);
  };

  // Embedded Early Warning Risk Scan combining Haversine proximity + Open Alerts + Health Review Flags
  const runRiskProximityScan = () => {
    const refLat = selected?.latitude ?? 0.3691;
    const refLng = selected?.longitude ?? 32.5668;
    const nearestZones = surveillanceZones
      .map((z) => ({
        zone: z,
        distanceKm: haversineKm(refLat, refLng, z.centerLat, z.centerLng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const openHealthAlerts = state.extension.alerts.filter(
      (a) => a.status === 'Open' && (a.severity === 'High' || a.severity === 'Medium'),
    ).length;
    const reviewFlocks = farmCtx.farmFlocks.filter((f) => f.health === 'Review').length;

    const closest = nearestZones[0];
    if (!closest) {
      setRiskScanSummary('Baseline low regional alert count. Continue standard gate biosecurity.');
      return;
    }
    const insideZone = closest.distanceKm <= closest.zone.radiusKm;
    setRiskScanSummary(
      insideZone
        ? `ELEVATED BUFFER: Selected pin is ${closest.distanceKm} km from "${closest.zone.title}" (inside ${closest.zone.radiusKm} km radius). ${openHealthAlerts} open farm alert(s) and ${reviewFlocks} flock(s) flagged for review — escalate clinical signs to Kampala Vet Services.`
        : `MONITORED PROXIMITY: Closest surveillance zone "${closest.zone.title}" is ${closest.distanceKm} km ${compassBearing(refLat, refLng, closest.zone.centerLat, closest.zone.centerLng)}. ${openHealthAlerts} open alert(s) and ${reviewFlocks} flock review flag(s) detected.`,
    );
  };

  const handleSaveOfflineGeo = () => {
    const savedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const ok = saveOfflineGeoSnapshot({
      savedAt,
      locations: canViewPrivateLocations ? locations : [],
      zones: surveillanceZones,
      services: SEED_NEARBY_SERVICES,
    });
    if (ok) {
      setOfflineCacheSavedAt(savedAt);
      setFeedback(`Saved offline GIS snapshot (${savedAt}): farm vectors, services, and early-warning zones remain readable offline.`);
    }
  };

  // Nearby Services sorted by Haversine distance from selected farm/origin
  const sortedServices = useMemo(() => {
    const refLat = selected?.latitude ?? 0.3691;
    const refLng = selected?.longitude ?? 32.5668;
    return SEED_NEARBY_SERVICES.map((svc) => ({
      ...svc,
      distanceKm: haversineKm(refLat, refLng, svc.latitude, svc.longitude),
      bearing: compassBearing(refLat, refLng, svc.latitude, svc.longitude),
    })).sort((a, b) => a.distanceKm - b.distanceKm);
  }, [selected?.latitude, selected?.longitude]);

  const navOrigin = deviceOrigin ?? { lat: 0.3476, lng: 32.5825 }; // Kampala reference or device GPS
  const navDistanceKm = selected ? haversineKm(navOrigin.lat, navOrigin.lng, selected.latitude, selected.longitude) : 0;
  const navBearing = selected ? compassBearing(navOrigin.lat, navOrigin.lng, selected.latitude, selected.longitude) : 'N';
  const huaweiStatuses = getHuaweiServiceStatuses();
  const iotStatus = huaweiStatuses.find((s) => s.id === 'iotda');

  const verifiedCount = locations.filter((l) => l.verificationStatus !== 'planning_unverified').length;

  return (
    <div className="page-stack">
      <MessageBar intent={canViewPrivateLocations ? 'info' : 'warning'}>
        <MessageBarBody>
          <MessageBarTitle>
            {canViewPrivateLocations
              ? 'Geographical Intelligence & Explicit Location Privacy'
              : 'Private Farm Location Shield Active'}
          </MessageBarTitle>
          {canViewPrivateLocations
            ? 'Device GPS coordinates are never collected without explicit consent. Verified registrations are clearly distinguished from synthetic planning markers.'
            : 'Exact private farm and poultry house GPS coordinates are hidden for your current role. You can inspect generalized regional disease zones and public value-chain service hubs.'}
        </MessageBarBody>
      </MessageBar>

      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}
      {error ? <FormError>{error}</FormError> : null}

      {/* Main GIS Map + Right Map Layers Studio inspired by uploaded GIS reference UI */}
      <section className="fg-shell" aria-label="FLOCKORA Geographical Intelligence Map">
        <header className="fg-topbar">
          <div className="fg-topbar-brand">
            <LayerRegular fontSize={20} style={{ color: '#4ade80' }} />
            <div>
              <strong style={{ display: 'block', fontSize: 15 }}>
                FLOCKORA Farm Geo &amp; Disease Early Warning
              </strong>
              <Caption1 style={{ color: '#cbd5e1' }}>
                {farmCtx.activeFarmName} · {offlineCacheSavedAt ? `Offline snapshot cached (${offlineCacheSavedAt})` : 'Offline vector grid active'}
              </Caption1>
            </div>
          </div>

          <div className="fg-topbar-actions">
            <Checkbox
              checked={gpsConsentGranted}
              onChange={(_, d) => setGpsConsentGranted(d.checked === true)}
              label={<span style={{ color: '#f8fafc', fontSize: 12 }}>GPS Consent</span>}
            />
            <Button size="small" appearance="secondary" icon={<LocationRegular />} onClick={captureBrowserGps}>
              Capture GPS
            </Button>
            {canEditGeo && (
              <Button size="small" appearance="secondary" icon={<AddRegular />} onClick={() => { setAddLocOpen(true); setError(''); }}>
                Map Farm / House
              </Button>
            )}
            {canReportDiseaseZone && (
              <Button size="small" appearance="secondary" icon={<WarningRegular />} onClick={() => { setReportZoneOpen(true); setError(''); }}>
                Report Disease Zone
              </Button>
            )}
            <Button size="small" appearance="primary" onClick={handleSaveOfflineGeo}>
              Save Offline Map
            </Button>
          </div>
        </header>

        <div className="fg-workbench">
          {/* Interactive GIS Canvas */}
          <div className="fg-canvas-stage">
            {showOnlineTiles && (
              <div className="fg-tile-backdrop" aria-hidden="true">
                {tileGrid.map((tile) => (
                  <img
                    key={tile.key}
                    src={tileUrl(basemap, zoomLevel, tile.x, tile.y)}
                    alt=""
                    onError={() => setTileLoadError(true)}
                  />
                ))}
              </div>
            )}

            {/* Floating Top-Left Summary + Early Warning Cards */}
            <div className="fg-floating-left">
              <div className="fg-float-card">
                <div className="split-row">
                  <strong style={{ fontSize: 13 }}>Mapped Assets</strong>
                  <Badge appearance="tint" color={canViewPrivateLocations ? 'success' : 'warning'}>
                    {canViewPrivateLocations ? 'Authorized' : 'District Only'}
                  </Badge>
                </div>
                <div className="fg-float-kpis">
                  <div>
                    <strong style={{ fontSize: 20, display: 'block', color: '#0f5629' }}>
                      {canViewPrivateLocations ? verifiedCount : '—'}
                    </strong>
                    <Caption1>Verified Pins</Caption1>
                  </div>
                  <div>
                    <strong style={{ fontSize: 20, display: 'block', color: '#b91c1c' }}>
                      {surveillanceZones.length}
                    </strong>
                    <Caption1>Alert Zones</Caption1>
                  </div>
                </div>
              </div>

              <div className="fg-float-card">
                <strong style={{ fontSize: 13 }}>Disease Early Warning</strong>
                <Caption1>
                  Correlate proximity to surveillance zones, respiratory stress alerts &amp; flock health flags.
                </Caption1>
                <Button size="small" appearance="primary" icon={<HeartPulseRegular />} onClick={runRiskProximityScan}>
                  Run Risk Scan
                </Button>
                {riskScanSummary && (
                  <Caption1 style={{ color: '#0f172a', background: '#fef3c7', padding: 6, borderRadius: 6 }}>
                    {riskScanSummary}
                  </Caption1>
                )}
              </div>
            </div>

            {/* Interactive SVG GIS Projection Viewport */}
            <svg viewBox="0 0 800 520" className="fg-vector-svg" role="img" aria-label="Interactive FLOCKORA Farm Geo Map">
              {/* Subtle Coordinate Grid Lines */}
              {[100, 200, 300, 400, 500, 600, 700].map((gx) => (
                <line key={`gx-${gx}`} x1={gx} y1={0} x2={gx} y2={520} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
              ))}
              {[80, 160, 240, 320, 400, 480].map((gy) => (
                <line key={`gy-${gy}`} x1={0} y1={gy} x2={800} y2={gy} stroke="rgba(255,255,255,0.12)" strokeDasharray="4 4" />
              ))}

              {/* Layer: Disease Surveillance Zones */}
              {showZones &&
                surveillanceZones.map((zone) => {
                  const pt = project(zone.centerLat, zone.centerLng);
                  const radPx = Math.max(24, Math.min(180, (zone.radiusKm / 111 / spanDeg) * 560));
                  const fill =
                    zone.severity === 'Critical Biosecurity'
                      ? 'rgba(220, 38, 38, 0.24)'
                      : zone.severity === 'Elevated'
                        ? 'rgba(234, 88, 12, 0.22)'
                        : 'rgba(250, 204, 21, 0.20)';
                  const stroke =
                    zone.severity === 'Critical Biosecurity'
                      ? '#ef4444'
                      : zone.severity === 'Elevated'
                        ? '#f97316'
                        : '#eab308';
                  const labelY = Math.max(18, pt.y - radPx - 6);
                  const clampedX = Math.max(310, Math.min(765, pt.x));
                  const anchorEnd = clampedX <= 420 ? 'start' : clampedX > 640 ? 'end' : 'middle';
                  return (
                    <g key={zone.id}>
                      <circle cx={pt.x} cy={pt.y} r={radPx} fill={fill} stroke={stroke} strokeWidth={2} strokeDasharray="6 4" />
                      <text x={clampedX} y={labelY} textAnchor={anchorEnd} fill="#fef08a" fontSize="11" fontWeight="700">
                        {zone.title} ({zone.radiusKm} km)
                      </text>
                    </g>
                  );
                })}

              {/* Layer: Farm Boundary Polygons */}
              {canViewPrivateLocations &&
                showFarms &&
                locations.map((loc) => {
                  if (!loc.boundaryPolygon || loc.boundaryPolygon.length < 3) return null;
                  const pts = loc.boundaryPolygon
                    .map((v) => {
                      const p = project(v.lat, v.lng);
                      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <polygon
                      key={`poly-${loc.id}`}
                      points={pts}
                      fill="rgba(217, 70, 239, 0.28)"
                      stroke="#f472b6"
                      strokeWidth={2.5}
                    />
                  );
                })}

              {/* Layer: Nearby Value-Chain Services */}
              {showServices &&
                SEED_NEARBY_SERVICES.map((svc) => {
                  const pt = project(svc.latitude, svc.longitude);
                  const color =
                    svc.category === 'Veterinary'
                      ? '#38bdf8'
                      : svc.category === 'Hatchery'
                        ? '#a855f7'
                        : svc.category === 'Feed Supplier'
                          ? '#f59e0b'
                          : '#14b8a6';
                  const onRightHalf = pt.x > 600;
                  return (
                    <g key={svc.id}>
                      <rect x={pt.x - 6} y={pt.y - 6} width={12} height={12} rx={3} fill={color} stroke="#ffffff" strokeWidth={1.5} />
                      <text
                        x={onRightHalf ? pt.x - 10 : pt.x + 10}
                        y={pt.y + 4}
                        textAnchor={onRightHalf ? 'end' : 'start'}
                        fill="#e2e8f0"
                        fontSize="11"
                        fontWeight="600"
                      >
                        {svc.category}: {svc.name.split('(')[0]!.trim()}
                      </text>
                    </g>
                  );
                })}

              {/* Layer: Farms & Individual Poultry Houses */}
              {canViewPrivateLocations ? (
                locations
                  .filter((loc) => (loc.type === 'Farm' ? showFarms : showHouses))
                  .map((loc, idx) => {
                    const pt = project(loc.latitude, loc.longitude);
                    const isSelected = loc.id === selected?.id;
                    const labelOffset =
                      loc.type === 'Farm'
                        ? { dx: 0, dy: -22, anchor: 'middle' as const }
                        : idx % 2 === 1
                          ? { dx: 16, dy: 12, anchor: 'start' as const }
                          : { dx: -16, dy: 18, anchor: 'end' as const };
                    return (
                      <g key={loc.id} style={{ cursor: 'pointer' }} onClick={() => chooseLocation(loc.id)}>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isSelected ? 11 : loc.type === 'Farm' ? 8 : 6}
                          fill={loc.type === 'Farm' ? '#22c55e' : '#f472b6'}
                          stroke="#ffffff"
                          strokeWidth={isSelected ? 3 : 1.5}
                        />
                        <text
                          x={pt.x + labelOffset.dx}
                          y={pt.y + labelOffset.dy}
                          textAnchor={labelOffset.anchor}
                          fill="#ffffff"
                          fontSize="12"
                          fontWeight="700"
                        >
                          {loc.name}
                        </text>
                      </g>
                    );
                  })
              ) : (
                <g>
                  <circle cx={400} cy={260} r={55} fill="rgba(148,163,184,0.22)" stroke="#cbd5e1" strokeDasharray="5 4" />
                  <text x={400} y={260} textAnchor="middle" fill="#f8fafc" fontSize="13" fontWeight="700">
                    District Aggregate Area (Farm Pins Redacted)
                  </text>
                </g>
              )}
            </svg>

            {/* Map Zoom & Center Toolbar */}
            <div className="fg-map-toolbar" aria-label="Map tools">
              <button type="button" className="fg-tool-btn" title="Zoom in" onClick={() => setZoomLevel((z) => Math.min(16, z + 1))}>+</button>
              <button type="button" className="fg-tool-btn" title="Zoom out" onClick={() => setZoomLevel((z) => Math.max(10, z - 1))}>−</button>
              <button type="button" className="fg-tool-btn" title="Recenter map" onClick={() => setZoomLevel(13)}><ArrowClockwiseRegular /></button>
            </div>

            {/* Live Coordinate Status Readout */}
            <div className="fg-coord-pill">
              {canViewPrivateLocations && selected
                ? `${selected.latitude.toFixed(4)}, ${selected.longitude.toFixed(4)} · WGS84 · Z${zoomLevel}`
                : `Kampala Regional View · Z${zoomLevel}`}
            </div>
          </div>

          {/* Right Map Layers & Basemap Panel */}
          <aside className="fg-layers-panel" aria-label="Map Layers Panel">
            <div>
              <strong style={{ display: 'block', marginBottom: 8 }}>Map Layers</strong>
              <div style={{ display: 'grid', gap: 6 }}>
                <label className="fg-layer-row">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="fg-swatch" style={{ background: '#e879f9' }} />
                    <span>Farms &amp; Boundaries</span>
                  </span>
                  <Checkbox checked={showFarms} onChange={(_, d) => setShowFarms(d.checked === true)} />
                </label>
                <label className="fg-layer-row">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="fg-swatch" style={{ background: '#f472b6' }} />
                    <span>Poultry Houses ({farmCtx.farmHouses.length})</span>
                  </span>
                  <Checkbox checked={showHouses} onChange={(_, d) => setShowHouses(d.checked === true)} />
                </label>
                <label className="fg-layer-row">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="fg-swatch" style={{ background: '#ef4444' }} />
                    <span>Disease Zones ({surveillanceZones.length})</span>
                  </span>
                  <Checkbox checked={showZones} onChange={(_, d) => setShowZones(d.checked === true)} />
                </label>
                <label className="fg-layer-row">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="fg-swatch" style={{ background: '#38bdf8' }} />
                    <span>Nearby Services ({SEED_NEARBY_SERVICES.length})</span>
                  </span>
                  <Checkbox checked={showServices} onChange={(_, d) => setShowServices(d.checked === true)} />
                </label>
              </div>
            </div>

            <div>
              <strong style={{ display: 'block', marginBottom: 6 }}>Basemap</strong>
              <label className="fg-radio-option">
                <input
                  type="radio"
                  name="basemap"
                  checked={basemap === 'satellite'}
                  disabled={state.settings.offlineMode}
                  onChange={() => setBasemap('satellite')}
                />
                <span>Esri World Satellite</span>
              </label>
              <label className="fg-radio-option">
                <input
                  type="radio"
                  name="basemap"
                  checked={basemap === 'osm'}
                  disabled={state.settings.offlineMode}
                  onChange={() => setBasemap('osm')}
                />
                <span>OpenStreetMap Streets</span>
              </label>
              <label className="fg-radio-option">
                <input
                  type="radio"
                  name="basemap"
                  checked={basemap === 'offline_vector'}
                  onChange={() => setBasemap('offline_vector')}
                />
                <span>Offline Topo Vector Grid</span>
              </label>
              {(state.settings.offlineMode || tileLoadError) && (
                <Caption1 style={{ color: '#92400e', display: 'flex', alignItems: 'center', gap: 4, marginTop: 4 }}>
                  <WifiOffRegular /> Running on guaranteed offline vector grid.
                </Caption1>
              )}
            </div>

            <Card className="panel-card" style={{ background: '#ffffff' }}>
              <Caption1 style={{ fontWeight: 700, display: 'block' }}>Location Consent Status</Caption1>
              <Caption1 style={{ display: 'block', marginTop: 4 }}>{gpsStatus}</Caption1>
              <Caption1 style={{ display: 'block', marginTop: 6, color: '#64748b' }}>
                {iotStatus ? `${iotStatus.name}: ${iotStatus.modeLabel}` : 'IoTDA Geo Bridge ready'}
              </Caption1>
            </Card>
          </aside>
        </div>
      </section>

      {/* Selected Farm/House Details, Verification Distinction, Navigation & Coordinate Editor */}
      {canViewPrivateLocations && selected ? (
        <div className="split-panels">
          <Card className="panel-card">
            <CardHeader
              header={
                <div className="split-row wrap-row" style={{ gap: 10 }}>
                  <strong>Selected Marker: {selected.name} ({selected.type})</strong>
                  <Badge
                    appearance="filled"
                    color={selected.verificationStatus === 'planning_unverified' ? 'warning' : 'success'}
                  >
                    {selected.verificationStatus === 'gps_captured'
                      ? 'GPS Captured'
                      : selected.verificationStatus === 'registered_verified'
                        ? 'Registered & Verified'
                        : 'Planning / Unverified'}
                  </Badge>
                </div>
              }
              description={selected.notes}
            />
            <div className="detail-grid" style={{ marginTop: 8 }}>
              <div>
                <Caption1>Coordinates (WGS84)</Caption1>
                <Body1><code>{selected.latitude.toFixed(5)}, {selected.longitude.toFixed(5)}</code></Body1>
              </div>
              <div>
                <Caption1>Geofence / Boundary</Caption1>
                <Body1>
                  {selected.radius} m buffer
                  {selected.boundaryPolygon ? ` · ${selected.boundaryPolygon.length}-point perimeter` : ''}
                </Body1>
              </div>
              <div>
                <Caption1>Navigation from Reference</Caption1>
                <Body1>
                  {navDistanceKm} km {navBearing} ({deviceOrigin ? 'From Live GPS' : 'From Kampala Center'})
                </Body1>
              </div>
              <div>
                <Caption1>Assigned Farm Stock</Caption1>
                <Body1>{farmCtx.farmFlocks.length} flock(s) · {farmCtx.liveBirds.toLocaleString()} birds</Body1>
              </div>
            </div>
            <div className="inline-actions" style={{ marginTop: 12 }}>
              <Button
                appearance="primary"
                icon={<CompassNorthwestRegular />}
                onClick={() =>
                  window.open(
                    `https://www.openstreetmap.org/directions?from=${navOrigin.lat}%2C${navOrigin.lng}&to=${selected.latitude}%2C${selected.longitude}`,
                    '_blank',
                    'noopener,noreferrer',
                  )
                }
              >
                Open Route Directions
              </Button>
              {navigate && (
                <Button appearance="outline" onClick={() => navigate('/farm-management')}>
                  Open Farm Houses
                </Button>
              )}
            </div>
          </Card>

          <Card className="panel-card">
            <CardHeader header={<strong>Manage Coordinates &amp; Verification Status</strong>} />
            <form className="page-form" onSubmit={saveSelectedCoordinates}>
              <Field label="Select farm or poultry house marker">
                <Dropdown
                  value={selected ? `${selected.name} · ${selected.type}` : ''}
                  selectedOptions={[selectedId]}
                  onOptionSelect={(_, d) => {
                    if (d.optionValue) chooseLocation(d.optionValue);
                  }}
                >
                  {locations.map((loc) => (
                    <Option
                      key={loc.id}
                      value={loc.id}
                      text={`${loc.name} · ${loc.type} (${loc.verificationStatus === 'planning_unverified' ? 'Unverified' : 'Verified'})`}
                    >
                      {loc.name} · {loc.type} ({loc.verificationStatus === 'planning_unverified' ? 'Unverified' : 'Verified'})
                    </Option>
                  ))}
                </Dropdown>
              </Field>
              <div className="filters-row">
                <Field label="Latitude" required>
                  <Input type="number" step="0.0001" value={latitude} onChange={(_, d) => setLatitude(d.value)} />
                </Field>
                <Field label="Longitude" required>
                  <Input type="number" step="0.0001" value={longitude} onChange={(_, d) => setLongitude(d.value)} />
                </Field>
                <Field label="Geofence (m)" required>
                  <Input type="number" min={5} value={radius} onChange={(_, d) => setRadius(d.value)} />
                </Field>
              </div>
              <Field label="Location notes">
                <Input value={notes} onChange={(_, d) => setNotes(d.value)} />
              </Field>
              {canEditGeo && (
                <Button type="submit" appearance="primary" icon={<CheckmarkRegular />}>
                  Save Location Coordinates
                </Button>
              )}
            </form>
          </Card>
        </div>
      ) : (
        <Card className="panel-card">
          <CardHeader
            header={<div className="inline-actions"><LockClosedRegular /><strong>Farm GPS Coordinates Redacted</strong></div>}
            description="Your role cannot access individual farm or poultry house coordinates without explicit Farmer consent."
          />
        </Card>
      )}

      {/* Nearby Value-Chain Services + Surveillance Zones & Regional Distribution Analytics */}
      <div className="split-panels">
        <Card className="panel-card">
          <SectionHeading title="Nearby Veterinary, Hatchery & Input Services" icon={<BuildingRegular />} />
          <div className="fc-table-wrap">
            <Table aria-label="Nearby poultry services">
              <TableHeader>
                <TableRow>
                  <TableHeaderCell>Service Provider</TableHeaderCell>
                  <TableHeaderCell>Category</TableHeaderCell>
                  <TableHeaderCell>Distance</TableHeaderCell>
                  <TableHeaderCell>Contact</TableHeaderCell>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedServices.map((svc) => (
                  <TableRow key={svc.id}>
                    <TableCell>
                      <strong>{svc.name}</strong>
                      <Caption1 style={{ display: 'block' }}>{svc.district}</Caption1>
                    </TableCell>
                    <TableCell><Badge appearance="outline">{svc.category}</Badge></TableCell>
                    <TableCell><strong>{svc.distanceKm} km {svc.bearing}</strong></TableCell>
                    <TableCell><Caption1>{svc.phone}</Caption1></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>

        <Card className="panel-card">
          <SectionHeading title="Farm Distribution Analytics (Registered Clusters)" icon={<ShieldCheckmarkRegular />} />
          <BarChartVisual
            title="Active Poultry Farms Mapped by District"
            data={DISTRICT_DISTRIBUTION_SEED}
            unit=" farms"
          />
          <Caption1 style={{ display: 'block', marginTop: 8 }}>
            Surveillance zones monitored: {surveillanceZones.map((z) => `${z.title} (${z.severity})`).join(' · ')}
          </Caption1>
        </Card>
      </div>

      {/* Add Mapped Location / Poultry House Dialog */}
      <AppDialog
        open={addLocOpen}
        title="Map New Farm or Poultry House Pin"
        description="Assign verified or GPS-captured coordinates to a farm perimeter or individual poultry house."
        onClose={() => { setAddLocOpen(false); setError(''); }}
        actions={<></>}
      >
        <form className="dialog-form" onSubmit={handleAddLocation}>
          <Field label="Location / house name" required>
            <Input value={newLocName} onChange={(_, d) => setNewLocName(d.value)} placeholder="e.g. House 3 — Grower Unit" />
          </Field>
          <Field label="Asset type">
            <Dropdown
              value={newLocType === 'House' ? 'Poultry House' : 'Registered Farm Boundary'}
              selectedOptions={[newLocType]}
              onOptionSelect={(_, d) => {
                if (d.optionValue === 'Farm' || d.optionValue === 'House') {
                  setNewLocType(d.optionValue);
                }
              }}
            >
              <Option value="House" text="Poultry House">Poultry House</Option>
              <Option value="Farm" text="Registered Farm Boundary">Registered Farm Boundary</Option>
            </Dropdown>
          </Field>
          <div className="filters-row">
            <Field label="Latitude" required>
              <Input type="number" step="0.0001" value={newLocLat} onChange={(_, d) => setNewLocLat(d.value)} />
            </Field>
            <Field label="Longitude" required>
              <Input type="number" step="0.0001" value={newLocLng} onChange={(_, d) => setNewLocLng(d.value)} />
            </Field>
            <Field label="Radius (m)">
              <Input type="number" min={5} value={newLocRadius} onChange={(_, d) => setNewLocRadius(d.value)} />
            </Field>
          </div>
          <Field label="Notes">
            <Input value={newLocNotes} onChange={(_, d) => setNewLocNotes(d.value)} />
          </Field>
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions">
            <Button type="button" appearance="secondary" onClick={() => setAddLocOpen(false)}>Cancel</Button>
            <Button type="submit" appearance="primary">Save Marker</Button>
          </div>
        </form>
      </AppDialog>

      {/* Report Disease Monitoring / Early Warning Zone Dialog */}
      <AppDialog
        open={reportZoneOpen}
        title="Report Disease Surveillance / Biosecurity Zone"
        description="Flags an early-warning radius around the selected region for surrounding farms and veterinary patrols."
        onClose={() => { setReportZoneOpen(false); setError(''); }}
        actions={<></>}
      >
        <form className="dialog-form" onSubmit={handleReportDiseaseZone}>
          <Field label="Surveillance zone title" required>
            <Input value={zoneTitle} onChange={(_, d) => setZoneTitle(d.value)} placeholder="e.g. Luweero Respiratory Alert Buffer" />
          </Field>
          <div className="filters-row">
            <Field label="District">
              <Input value={zoneDistrict} onChange={(_, d) => setZoneDistrict(d.value)} />
            </Field>
            <Field label="Buffer radius (km)">
              <Input type="number" step="0.5" min={0.5} value={zoneRadiusKm} onChange={(_, d) => setZoneRadiusKm(d.value)} />
            </Field>
            <Field label="Severity level">
              <Dropdown
                value={zoneSeverity}
                selectedOptions={[zoneSeverity]}
                onOptionSelect={(_, d) => {
                  if (d.optionValue) {
                    setZoneSeverity(d.optionValue as DiseaseSurveillanceZone['severity']);
                  }
                }}
              >
                <Option value="Watch" text="Watch">Watch</Option>
                <Option value="Elevated" text="Elevated">Elevated</Option>
                <Option value="Critical Biosecurity" text="Critical Biosecurity">Critical Biosecurity</Option>
              </Dropdown>
            </Field>
          </div>
          <Field label="Biosecurity advisory" required>
            <Input value={zoneAdvisory} onChange={(_, d) => setZoneAdvisory(d.value)} placeholder="e.g. Isolate symptomatic birds and restrict transport crates." />
          </Field>
          {error ? <FormError>{error}</FormError> : null}
          <div className="dialog-actions">
            <Button type="button" appearance="secondary" onClick={() => setReportZoneOpen(false)}>Cancel</Button>
            <Button type="submit" appearance="primary">Publish Early Warning Zone</Button>
          </div>
        </form>
      </AppDialog>
    </div>
  );
}
