import {
  Badge,
  Body1,
  Button,
  Card,
  Caption1,
  Dropdown,
  Field,
  Input,
  Option,
  Select,
  Textarea,
} from '@fluentui/react-components';
import {
  AddRegular,
  ArrowDownloadRegular,
  ArrowRightRegular,
  BuildingRegular,
  CameraRegular,
  ChartMultipleRegular,
  CheckmarkRegular,
  ClipboardTaskRegular,
  DataBarVerticalRegular,
  FoodEggRegular,
  FoodRegular,
  HeartPulseRegular,
  HistoryRegular,
  HomeRegular,
  LeafTwoRegular,
  LocalLanguageRegular,
  PeopleRegular,
  ShieldCheckmarkRegular,
  WeatherSunnyRegular,
} from '@fluentui/react-icons';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { DailyFarmRecord, Flock, FlockCycleHistory, HousingRecord, RegisteredFarm } from '../api/types';
import { AppDialog } from '../components/AppDialog';
import { FormError, ValueChainStrip } from '../components/PagePrimitives';
import { ClimateBar, GroupedDualBarChart, TrendAreaChart } from '../components/VisualCharts';
import { calculateTrustScore } from '../finance/agriCredit';
import { ROLE_DEFINITIONS } from '../rbac/matrix';
import { useAuth } from '../state/AuthProvider';
import { useFarm } from '../state/FarmProvider';
import { makeAudit, makeRecordId } from '../utils/records';

export type FarmSection =
  | 'overview'
  | 'registration'
  | 'houses'
  | 'flocks'
  | 'records'
  | 'monitoring'
  | 'staff'
  | 'performance'
  | 'history';

const FARM_OWNERSHIP_OPTIONS: RegisteredFarm['ownership'][] = [
  'Owner-operated',
  'Family Partnership',
  'Cooperative Member',
  'Commercial Lease',
];

const FARM_TYPE_OPTIONS: RegisteredFarm['farmType'][] = [
  'Layer',
  'Broiler',
  'Dual-purpose',
  'Breeding & Hatchery',
];

const PRODUCTION_TYPES: NonNullable<Flock['productionType']>[] = [
  'Layer',
  'Broiler',
  'Dual-purpose',
  'Breeder',
];

export function FarmManagementPage() {
  const { state, dispatch } = useFarm();
  const { actor, users } = useAuth();
  const navigate = useNavigate();
  const { section } = useParams<{ section?: string }>();

  const resolveSection = (raw?: string): FarmSection => {
    if (
      raw === 'overview'
      || raw === 'registration'
      || raw === 'houses'
      || raw === 'flocks'
      || raw === 'records'
      || raw === 'monitoring'
      || raw === 'staff'
      || raw === 'performance'
      || raw === 'history'
    ) {
      return raw;
    }
    return 'overview';
  };

  const [activeSection, setActiveSection] = useState<FarmSection>(() => resolveSection(section));
  useEffect(() => {
    setActiveSection(resolveSection(section));
  }, [section]);

  const switchSection = (next: FarmSection) => {
    setActiveSection(next);
    navigate(next === 'overview' ? '/farms' : `/farms/${next}`);
  };

  const farms = useMemo<RegisteredFarm[]>(() => {
    if (state.extension.registeredFarms?.length) return state.extension.registeredFarms;
    return [
      {
        id: 'farm-kawempe-1',
        name: state.settings.farmName,
        location: 'Kampala, Central Region',
        ownership: 'Owner-operated',
        farmType: 'Layer',
        ownerName: actor?.fullName ?? state.settings.profileName,
        createdAt: '2026-01-12',
      },
    ];
  }, [state.extension.registeredFarms, state.settings.farmName, actor?.fullName, state.settings.profileName]);

  const activeFarmId = state.extension.activeFarmId ?? farms[0]!.id;
  const activeFarm = farms.find((f) => f.id === activeFarmId) ?? farms[0]!;

  // Farm-scoped data (falls back smoothly for seeded farm-kawempe-1 records)
  const farmHouses = useMemo(
    () => state.extension.houses.filter((h) => (h.farmId ?? 'farm-kawempe-1') === activeFarm.id),
    [state.extension.houses, activeFarm.id],
  );
  const farmFlocks = useMemo(
    () => state.flocks.filter((f) => (f.farmId ?? 'farm-kawempe-1') === activeFarm.id),
    [state.flocks, activeFarm.id],
  );
  const farmRecords = useMemo(
    () => (state.extension.dailyFarmRecords ?? []).filter((r) => r.farmId === activeFarm.id),
    [state.extension.dailyFarmRecords, activeFarm.id],
  );
  const farmHistory = useMemo(
    () => (state.extension.flockHistory ?? []).filter((h) => h.farmId === activeFarm.id),
    [state.extension.flockHistory, activeFarm.id],
  );

  // Computed metrics for Birdoo-style 4 quadrant cards & ration summary
  const liveBirds = farmFlocks.reduce((s, f) => s + f.birds, 0);
  const mortalityCount = farmFlocks.reduce((s, f) => s + (f.mortality ?? 0), 0);
  const harvestedCount = farmFlocks.reduce((s, f) => s + (f.harvested ?? 0), 0);
  const placedBirds = liveBirds + mortalityCount + harvestedCount;
  const mortalityPct = placedBirds > 0 ? ((mortalityCount / placedBirds) * 100).toFixed(1) : '0.0';

  const layerCount = farmFlocks.filter((f) => (f.productionType ?? 'Layer') === 'Layer').reduce((s, f) => s + f.birds, 0);
  const dualCount = farmFlocks.filter((f) => f.productionType === 'Dual-purpose').reduce((s, f) => s + f.birds, 0);
  const totalCapacity = farmHouses.reduce((s, h) => s + h.capacity, 0);
  const occupancyPct = totalCapacity > 0 ? Math.round((liveBirds / totalCapacity) * 100) : 0;

  const avgTemp = farmHouses.length
    ? Math.round((farmHouses.reduce((s, h) => s + h.temperature, 0) / farmHouses.length) * 10) / 10
    : 26;
  const avgHumidity = farmHouses.length
    ? Math.round(farmHouses.reduce((s, h) => s + h.humidity, 0) / farmHouses.length)
    : 64;
  const avgWater = farmHouses.length
    ? Math.round(farmHouses.reduce((s, h) => s + (h.waterLevelPercent ?? 80), 0) / farmHouses.length)
    : 80;

  const todayEggs = state.eggs.filter((b) => b.collectedAt.startsWith('Today')).reduce((s, b) => s + b.count, 0);
  const avgTarget = farmFlocks.length
    ? Math.round(farmFlocks.reduce((s, f) => s + f.targetPercent, 0) / farmFlocks.length)
    : 0;
  const totalFeedKg = farmRecords.reduce((s, r) => s + r.feedUsedKg, 0);
  const totalWaterL = farmRecords.reduce((s, r) => s + r.waterLiters, 0);
  const trustScore = calculateTrustScore(state).score;

  // Forms state
  const [feedback, setFeedback] = useState('');
  const [formError, setFormError] = useState('');

  // 1. Register Farm modal
  const [regOpen, setRegOpen] = useState(false);
  const [regName, setRegName] = useState('');
  const [regLocation, setRegLocation] = useState('');
  const [regOwnership, setRegOwnership] = useState<RegisteredFarm['ownership']>('Owner-operated');
  const [regType, setRegType] = useState<RegisteredFarm['farmType']>('Layer');

  // 2. Add Poultry House form
  const [houseName, setHouseName] = useState('');
  const [houseType, setHouseType] = useState('Deep litter');
  const [houseCap, setHouseCap] = useState('400');

  // 3. Add Flock form
  const [flockBreed, setFlockBreed] = useState('');
  const [flockCount, setFlockCount] = useState('');
  const [flockHouse, setFlockHouse] = useState(farmHouses[0]?.name ?? 'House 1');
  const [flockAgeWeeks, setFlockAgeWeeks] = useState('18');
  const [flockStockDate, setFlockStockDate] = useState('2026-12-01');
  const [flockProdType, setFlockProdType] = useState<NonNullable<Flock['productionType']>>('Layer');

  // 4. Daily Farm Records form
  const [recHouseId, setRecHouseId] = useState(farmHouses[0]?.id ?? 'house-1');
  const [recFlockId, setRecFlockId] = useState(farmFlocks[0]?.id ?? '');
  const [recFeedKg, setRecFeedKg] = useState('45');
  const [recFeedType, setRecFeedType] = useState<DailyFarmRecord['feedType']>('Layer');
  const [recWaterL, setRecWaterL] = useState('85');
  const [recMortality, setRecMortality] = useState('0');
  const [recNote, setRecNote] = useState('');

  // 5. Monitoring form
  const [monHouseId, setMonHouseId] = useState(farmHouses[0]?.id ?? 'house-1');
  const [monTemp, setMonTemp] = useState('26');
  const [monHum, setMonHum] = useState('63');
  const [monWater, setMonWater] = useState('82');

  // 6. Staff assignment form
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<'Farm manager' | 'Worker'>('Worker');

  useEffect(() => {
    if (farmHouses.length && !farmHouses.some((h) => h.id === recHouseId)) {
      setRecHouseId(farmHouses[0]!.id);
      setMonHouseId(farmHouses[0]!.id);
      setFlockHouse(farmHouses[0]!.name);
    }
    if (farmFlocks.length && !farmFlocks.some((f) => f.id === recFlockId)) {
      setRecFlockId(farmFlocks[0]!.id);
    }
  }, [activeFarm.id, farmHouses, farmFlocks, recHouseId, recFlockId]);

  const handleRegisterFarm = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!regName.trim() || !regLocation.trim()) {
      setFormError('Enter both farm name and district/location.');
      return;
    }
    const newFarm: RegisteredFarm = {
      id: makeRecordId('farm'),
      name: regName.trim(),
      location: regLocation.trim(),
      ownership: regOwnership,
      farmType: regType,
      ownerName: actor?.fullName ?? state.settings.profileName,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    dispatch({
      type: 'register-farm',
      farm: newFarm,
      audit: makeAudit('Farm registered', `${newFarm.name} (${newFarm.farmType} · ${newFarm.location})`),
    });
    setRegOpen(false);
    setRegName('');
    setRegLocation('');
    setFormError('');
    setFeedback(`Registered "${newFarm.name}" and set as active farm workspace.`);
  };

  const handleAddHouse = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cap = Number(houseCap);
    if (!houseName.trim() || !Number.isInteger(cap) || cap <= 0) {
      setFormError('Enter a valid poultry house name and capacity.');
      return;
    }
    const newHouse: HousingRecord = {
      id: makeRecordId('house'),
      farmId: activeFarm.id,
      name: houseName.trim(),
      type: houseType,
      capacity: cap,
      flockId: farmFlocks[0]?.id ?? '',
      temperature: 26,
      humidity: 62,
      waterLevelPercent: 85,
      maintenanceDue: 'Scheduled',
      maintenanceStatus: 'Scheduled',
    };
    dispatch({
      type: 'update-extension',
      extension: {
        ...state.extension,
        houses: [...state.extension.houses, newHouse],
      },
      audit: makeAudit('Poultry house registered', `${newHouse.name} at ${activeFarm.name}`),
    });
    setHouseName('');
    setFormError('');
    setFeedback(`Added poultry house "${newHouse.name}" to ${activeFarm.name}.`);
  };

  const handleAddFlock = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const birds = Number(flockCount);
    const age = Number(flockAgeWeeks);
    if (!flockBreed.trim() || !Number.isInteger(birds) || birds <= 0) {
      setFormError('Enter a breed and valid positive bird count.');
      return;
    }
    const newFlock: Flock = {
      id: `FLOCK-${String.fromCharCode(65 + (state.flocks.length % 26))}${state.flocks.length + 1}`,
      farmId: activeFarm.id,
      breed: flockBreed.trim(),
      birds,
      house: flockHouse || 'House 1',
      targetPercent: flockProdType === 'Layer' ? 90 : 88,
      health: 'Healthy',
      ageWeeks: Number.isFinite(age) ? age : 18,
      stockingDate: flockStockDate,
      productionType: flockProdType,
      mortality: 0,
      harvested: 0,
    };
    dispatch({ type: 'add-flock', flock: newFlock });
    dispatch({
      type: 'add-audit',
      audit: makeAudit('Flock stocked', `${newFlock.id} · ${newFlock.breed} (${birds} birds) at ${activeFarm.name}`),
    });
    setFlockBreed('');
    setFlockCount('');
    setFormError('');
    setFeedback(`Stocked flock ${newFlock.id} (${birds} ${newFlock.breed}) at ${activeFarm.name}.`);
  };

  const handleAddDailyRecord = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const feedKg = Number(recFeedKg);
    const waterL = Number(recWaterL);
    const mortality = Number(recMortality);
    if (!Number.isFinite(feedKg) || feedKg < 0 || !Number.isFinite(waterL) || waterL < 0 || !Number.isInteger(mortality) || mortality < 0) {
      setFormError('Enter non-negative feed, water, and whole-number mortality values.');
      return;
    }
    const houseObj = farmHouses.find((h) => h.id === recHouseId) ?? farmHouses[0];
    const record: DailyFarmRecord = {
      id: makeRecordId('frec'),
      farmId: activeFarm.id,
      houseId: houseObj?.id ?? recHouseId,
      houseName: houseObj?.name ?? 'House 1',
      flockId: recFlockId || (farmFlocks[0]?.id ?? 'Unassigned'),
      feedUsedKg: feedKg,
      feedType: recFeedType,
      waterLiters: waterL,
      mortalityCount: mortality,
      healthObservation: recNote.trim() || 'Routine daily check logged.',
      recordedBy: actor?.fullName ?? state.settings.profileName,
      recordedAt: `Today · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
    };
    dispatch({
      type: 'add-farm-record',
      record,
      audit: makeAudit('Daily farm record saved', `${record.houseName} · ${feedKg} kg feed · ${waterL} L water`),
    });
    setRecNote('');
    setRecMortality('0');
    setFormError('');
    setFeedback(`Saved farm record for ${record.houseName} (${feedKg} kg feed, ${waterL} L water).`);
  };

  const handleSaveMonitoring = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const temp = Number(monTemp);
    const hum = Number(monHum);
    const water = Number(monWater);
    if (!Number.isFinite(temp) || !Number.isFinite(hum) || !Number.isFinite(water)) return;
    const hObj = farmHouses.find((h) => h.id === monHouseId);
    dispatch({
      type: 'update-house-monitoring',
      houseId: monHouseId,
      temperature: temp,
      humidity: hum,
      waterLevelPercent: Math.max(0, Math.min(100, water)),
      audit: makeAudit('House monitoring updated', `${hObj?.name ?? monHouseId}: ${temp}°C, ${hum}% RH, ${water}% water`),
    });
    setFeedback(`Updated environmental & water monitoring for ${hObj?.name ?? monHouseId}.`);
  };

  const handleAssignStaff = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!staffName.trim()) {
      setFormError('Enter staff member name.');
      return;
    }
    dispatch({
      type: 'assign-farm-staff',
      staff: {
        id: makeRecordId('staff'),
        name: `${staffName.trim()} · ${activeFarm.name}`,
        role: staffRole,
        status: 'Active',
      },
      audit: makeAudit('Staff assigned to farm', `${staffName.trim()} (${staffRole}) -> ${activeFarm.name}`),
    });
    setStaffName('');
    setFormError('');
    setFeedback(`Assigned "${staffName.trim()}" as ${staffRole} on ${activeFarm.name}.`);
  };

  const archiveFlockToHistory = (flock: Flock) => {
    const mort = flock.mortality ?? 0;
    const history: FlockCycleHistory = {
      id: makeRecordId('hist'),
      farmId: activeFarm.id,
      house: flock.house,
      breed: flock.breed,
      productionType: flock.productionType ?? 'Layer',
      birdsPlaced: flock.birds + mort + (flock.harvested ?? 0),
      mortalityCount: mort,
      harvestedCount: flock.birds + (flock.harvested ?? 0),
      avgLayPercent: flock.targetPercent,
      eggsTotal: todayEggs * 30,
      startedAt: flock.stockingDate ?? '2026-01-15',
      completedAt: new Date().toISOString().slice(0, 10),
      outcomeNote: `Cycle completed and archived from ${activeFarm.name} (${flock.house}).`,
    };
    dispatch({
      type: 'complete-flock-cycle',
      flockId: flock.id,
      history,
      audit: makeAudit('Flock cycle archived', `${flock.id} (${flock.breed}) moved to Farm History`),
    });
    setFeedback(`Archived ${flock.id} (${flock.breed}) into Farm History.`);
  };

  const exportFarmReport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      farm: activeFarm,
      houses: farmHouses,
      flocks: farmFlocks,
      dailyRecords: farmRecords,
      history: farmHistory,
      kpis: { placedBirds, liveBirds, mortalityCount, mortalityPct, occupancyPct, avgTemp, avgHumidity, avgWater, trustScore },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `flockora-${activeFarm.name.toLowerCase().replace(/\s+/g, '-')}-report.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(`Exported complete operational report for ${activeFarm.name}.`);
  };

  const rationSummary = useMemo(() => {
    const sumByType = (type: DailyFarmRecord['feedType']) =>
      farmRecords.filter((r) => r.feedType === type).reduce((s, r) => s + r.feedUsedKg, 0);
    return [
      { label: 'Starter Mash', used: sumByType('Starter'), avail: 120 },
      { label: 'Grower Mash', used: sumByType('Grower'), avail: 185 },
      { label: 'Layer Mash', used: sumByType('Layer'), avail: 310 },
      { label: 'Finisher Ration', used: sumByType('Finisher'), avail: 95 },
      { label: 'Water & Stock', used: totalWaterL, avail: farmHouses.length * 500, unit: 'L' },
    ];
  }, [farmRecords, totalWaterL, farmHouses.length]);

  return (
    <div className="page-stack">
      {/* Top Bar matching uploaded Birdoo layout */}
      <section className="fm-topbar" aria-label="Farm management header and farm switcher">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div className="fm-farm-selector-wrap">
            <span className="fm-farm-dot" aria-hidden="true" />
            <Dropdown
              size="small"
              aria-label="Select active farm"
              value={activeFarm.name}
              selectedOptions={[activeFarm.id]}
              onOptionSelect={(_, d) => {
                const chosen = farms.find((f) => f.id === d.optionValue);
                if (chosen) {
                  dispatch({ type: 'set-active-farm', farmId: chosen.id, farmName: chosen.name });
                  setFeedback(`Switched central farm context to "${chosen.name}".`);
                }
              }}
              style={{ minWidth: 165 }}
            >
              {farms.map((f) => (
                <Option key={f.id} value={f.id} text={`${f.name} · ${f.location}`}>
                  {f.name} ({f.farmType})
                </Option>
              ))}
            </Dropdown>
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#142219' }}>Farm Management</h1>
            <Caption1>Central farm &amp; house records shared across Vision, LocalVoice, Herbal Network, and Connect.</Caption1>
          </div>
        </div>

        <div className="row-actions">
          <Button className="gov-btn-outline" icon={<ArrowDownloadRegular />} onClick={exportFarmReport}>
            Export report
          </Button>
          <Button className="gov-btn-primary" icon={<AddRegular />} onClick={() => { setFormError(''); setRegOpen(true); }}>
            Register Farm
          </Button>
        </div>
      </section>

      {/* Navigation Pill Tabs for All 8 Farm Management Modules */}
      <nav className="fm-pill-tabs" aria-label="Farm management sections">
        {[
          { id: 'overview', label: 'Overview', icon: <DataBarVerticalRegular /> },
          { id: 'registration', label: '1. Farm Registration', icon: <HomeRegular /> },
          { id: 'houses', label: '2. Poultry Houses', icon: <BuildingRegular /> },
          { id: 'flocks', label: '3. Flock Management', icon: <PeopleRegular /> },
          { id: 'records', label: '4. Farm Records', icon: <ClipboardTaskRegular /> },
          { id: 'monitoring', label: '5. Monitoring', icon: <WeatherSunnyRegular /> },
          { id: 'staff', label: '6. Staff', icon: <ShieldCheckmarkRegular /> },
          { id: 'performance', label: '7. Performance', icon: <ChartMultipleRegular /> },
          { id: 'history', label: '8. Farm History', icon: <HistoryRegular /> },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={activeSection === tab.id ? 'fm-pill-btn fm-pill-btn--active' : 'fm-pill-btn'}
            onClick={() => switchSection(tab.id as FarmSection)}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      {feedback ? <div className="inline-success" role="status">{feedback}</div> : null}
      {formError ? <FormError>{formError}</FormError> : null}

      {/* OVERVIEW / OPERATIONS (Exact 4-Quad + Farm Strip + 5 Ration Cards + Houses/Flocks Table) */}
      {activeSection === 'overview' ? (
        <>
          <section className="fm-quad-grid" aria-label="Farm operations metrics">
            <Card className="fm-quad-card">
              <div className="fm-quad-head">
                <span className="fm-quad-icon"><HeartPulseRegular /></span>
                <span>Livability</span>
              </div>
              <div className="fm-quad-pairs">
                <div className="fm-quad-item"><span>Placed</span><strong>{placedBirds.toLocaleString()}</strong></div>
                <div className="fm-quad-item"><span>Active</span><strong>{liveBirds.toLocaleString()}</strong></div>
                <div className="fm-quad-item"><span>Mortality</span><strong>{mortalityCount}</strong></div>
                <div className="fm-quad-item"><span>Mortality (%)</span><strong>{mortalityPct}%</strong></div>
                <div className="fm-quad-item"><span>Harvested</span><strong>{harvestedCount}</strong></div>
                <div className="fm-quad-item"><span>Flocks</span><strong>{farmFlocks.length}</strong></div>
              </div>
              <div className="fm-quad-footer">
                <button type="button" className="fm-view-report-link" onClick={() => switchSection('records')}>
                  View Report →
                </button>
              </div>
            </Card>

            <Card className="fm-quad-card">
              <div className="fm-quad-head">
                <span className="fm-quad-icon"><BuildingRegular /></span>
                <span>Size &amp; Housing</span>
              </div>
              <div className="fm-quad-pairs">
                <div className="fm-quad-item"><span>Layer Birds</span><strong>{layerCount.toLocaleString()}</strong></div>
                <div className="fm-quad-item"><span>Dual-Purpose</span><strong>{dualCount.toLocaleString()}</strong></div>
                <div className="fm-quad-item"><span>Houses</span><strong>{farmHouses.length}</strong></div>
                <div className="fm-quad-item"><span>Total Capacity</span><strong>{totalCapacity.toLocaleString()}</strong></div>
                <div className="fm-quad-item"><span>Occupancy</span><strong>{occupancyPct}%</strong></div>
                <div className="fm-quad-item"><span>Farm Type</span><strong>{activeFarm.farmType}</strong></div>
              </div>
              <div className="fm-quad-footer">
                <button type="button" className="fm-view-report-link" onClick={() => switchSection('houses')}>
                  View Report →
                </button>
              </div>
            </Card>

            <Card className="fm-quad-card">
              <div className="fm-quad-head">
                <span className="fm-quad-icon"><WeatherSunnyRegular /></span>
                <span>Monitoring</span>
              </div>
              <div className="fm-quad-pairs">
                <div className="fm-quad-item"><span>Avg Temp</span><strong>{avgTemp}°C</strong></div>
                <div className="fm-quad-item"><span>Avg Humidity</span><strong>{avgHumidity}%</strong></div>
                <div className="fm-quad-item"><span>Water Level</span><strong>{avgWater}%</strong></div>
                <div className="fm-quad-item"><span>Water Logged</span><strong>{totalWaterL} L</strong></div>
                <div className="fm-quad-item"><span>Records Today</span><strong>{farmRecords.length}</strong></div>
                <div className="fm-quad-item"><span>Open Alerts</span><strong>{state.extension.alerts.filter((a) => a.status === 'Open').length}</strong></div>
              </div>
              <div className="fm-quad-footer">
                <button type="button" className="fm-view-report-link" onClick={() => switchSection('monitoring')}>
                  View Report →
                </button>
              </div>
            </Card>

            <Card className="fm-quad-card">
              <div className="fm-quad-head">
                <span className="fm-quad-icon"><ChartMultipleRegular /></span>
                <span>Performance</span>
              </div>
              <div className="fm-quad-pairs">
                <div className="fm-quad-item"><span>Lay Target</span><strong>{avgTarget}%</strong></div>
                <div className="fm-quad-item"><span>Eggs Today</span><strong>{todayEggs.toLocaleString()}</strong></div>
                <div className="fm-quad-item"><span>Feed Used</span><strong>{totalFeedKg} kg</strong></div>
                <div className="fm-quad-item"><span>Trust Score</span><strong>{trustScore}/100</strong></div>
                <div className="fm-quad-item"><span>Cycles Archived</span><strong>{farmHistory.length}</strong></div>
                <div className="fm-quad-item"><span>Ownership</span><strong>{activeFarm.ownership.split(' ')[0]}</strong></div>
              </div>
              <div className="fm-quad-footer">
                <button type="button" className="fm-view-report-link" onClick={() => switchSection('performance')}>
                  View Report →
                </button>
              </div>
            </Card>
          </section>

          {/* Active Farm Bar */}
          <Card className="fm-summary-bar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 15, color: '#142219' }}>
                {activeFarm.name} | {activeFarm.location} | {farmHouses.length} Houses | {activeFarm.farmType}
              </strong>
              <Badge appearance="tint" color="success">{activeFarm.ownership}</Badge>
            </div>
            <div className="row-actions">
              <Button size="small" appearance="outline" onClick={() => switchSection('staff')}>Staff ({state.extension.users.length})</Button>
              <Button size="small" className="gov-btn-primary" onClick={() => switchSection('performance')}>
                Full Report →
              </Button>
            </div>
          </Card>

          {/* 5 Ration / Resource Stage Cards */}
          <section className="fm-ration-grid" aria-label="Feed rations and water summary">
            {rationSummary.map((r) => (
              <Card key={r.label} className="fm-ration-card">
                <div className="fm-ration-top">
                  <span className="fm-ration-circle">
                    <FoodRegular />
                  </span>
                  <span className="fm-ration-title">{r.label}</span>
                </div>
                <div className="fm-ration-rows">
                  <div className="fm-ration-row"><span>Available</span><strong>{r.avail} {r.unit ?? 'kgs'}</strong></div>
                  <div className="fm-ration-row"><span>Consumed</span><strong>{r.used} {r.unit ?? 'kgs'}</strong></div>
                </div>
              </Card>
            ))}
          </section>

          {/* Houses & Flocks Status Table */}
          <Card className="gov-table-card">
            <div className="gov-table-toolbar">
              <span className="gov-table-title">ACTIVE HOUSES &amp; FLOCKS · {activeFarm.name}</span>
              <div className="row-actions">
                <Button size="small" appearance="outline" onClick={() => switchSection('flocks')}>+ Add Flock</Button>
                <Button size="small" appearance="outline" onClick={() => switchSection('houses')}>+ Add House</Button>
              </div>
            </div>
            <div className="gov-table-scroll">
              <table className="gov-table" aria-label="Active farm houses and flocks">
                <thead>
                  <tr>
                    <th>HOUSE / FLOCK</th>
                    <th>BREED &amp; TYPE</th>
                    <th>AGE (WKS)</th>
                    <th>STOCKING DATE</th>
                    <th>LIVE BIRDS</th>
                    <th>MORTALITY (%)</th>
                    <th>TEMP / WATER</th>
                    <th>VISION</th>
                  </tr>
                </thead>
                <tbody>
                  {farmHouses.map((house) => {
                    const flock = farmFlocks.find((f) => f.id === house.flockId || f.house === house.name);
                    const fPlaced = (flock?.birds ?? 0) + (flock?.mortality ?? 0) + (flock?.harvested ?? 0);
                    const fMortPct = fPlaced > 0 ? (((flock?.mortality ?? 0) / fPlaced) * 100).toFixed(1) : '0.0';
                    return (
                      <tr key={house.id}>
                        <td>
                          <div className="gov-role-cell">
                            <span className="gov-role-badge-icon"><HomeRegular /></span>
                            <div>
                              <strong>{house.name}</strong>
                              <br />
                              <Caption1>{flock?.id ?? 'No flock assigned'} · Cap {house.capacity}</Caption1>
                            </div>
                          </div>
                        </td>
                        <td>{flock ? `${flock.breed} (${flock.productionType ?? 'Layer'})` : house.type}</td>
                        <td>{flock?.ageWeeks ?? '—'}</td>
                        <td>{flock?.stockingDate ?? '—'}</td>
                        <td><strong>{flock ? flock.birds.toLocaleString() : '0'}</strong></td>
                        <td>{fMortPct}%</td>
                        <td>{house.temperature}°C · {house.humidity}% RH · Water {house.waterLevelPercent ?? 80}%</td>
                        <td>
                          <Button size="small" appearance="subtle" icon={<ArrowRightRegular />} onClick={() => navigate('/vision')}>
                            Scan
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Cross-Module Ecosystem Integration Strip */}
          <Card className="fm-module-ribbon" aria-label="Connected FLOCKORA ecosystem modules">
            <div style={{ display: 'grid', gap: 2 }}>
              <strong>Central Farm Context Active Across FLOCKORA Modules</strong>
              <Caption1>Every module reads verified farm, house, and flock records from {activeFarm.name}.</Caption1>
            </div>
            <div className="row-actions" style={{ flexWrap: 'wrap' }}>
              <Button size="small" appearance="outline" icon={<CameraRegular />} onClick={() => navigate('/vision?tab=flock')}>Flock Vision</Button>
              <Button size="small" appearance="outline" icon={<FoodEggRegular />} onClick={() => navigate('/vision?tab=egg')}>Egg Vision</Button>
              <Button size="small" appearance="outline" icon={<LocalLanguageRegular />} onClick={() => navigate('/localvoice')}>LocalVoice</Button>
              <Button size="small" appearance="outline" icon={<LeafTwoRegular />} onClick={() => navigate('/herbal')}>Herbal Network</Button>
              <Button size="small" appearance="outline" icon={<BuildingRegular />} onClick={() => navigate('/partners')}>FLOCKORA Connect</Button>
            </div>
          </Card>
        </>
      ) : null}

      {/* 1. FARM REGISTRATION */}
      {activeSection === 'registration' ? (
        <div className="content-grid content-grid--two">
          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--green">
              <span>Register New Poultry Farm</span>
              <Badge appearance="filled" color="success">{farms.length} registered</Badge>
            </div>
            <form className="page-form" onSubmit={handleRegisterFarm}>
              <Field label="Farm Name" required>
                <Input value={regName} onChange={(_, d) => setRegName(d.value)} placeholder="e.g. Mukono Layers Estate" />
              </Field>
              <Field label="Location / District" required>
                <Input value={regLocation} onChange={(_, d) => setRegLocation(d.value)} placeholder="e.g. Mukono District, Central" />
              </Field>
              <Field label="Ownership Structure">
                <Dropdown value={regOwnership} selectedOptions={[regOwnership]} onOptionSelect={(_, d) => { if (d.optionValue) setRegOwnership(d.optionValue as RegisteredFarm['ownership']); }}>
                  {FARM_OWNERSHIP_OPTIONS.map((opt) => <Option key={opt} value={opt} text={opt}>{opt}</Option>)}
                </Dropdown>
              </Field>
              <Field label="Farm Production Type">
                <Dropdown value={regType} selectedOptions={[regType]} onOptionSelect={(_, d) => { if (d.optionValue) setRegType(d.optionValue as RegisteredFarm['farmType']); }}>
                  {FARM_TYPE_OPTIONS.map((opt) => <Option key={opt} value={opt} text={opt}>{opt}</Option>)}
                </Dropdown>
              </Field>
              <Button type="submit" appearance="primary" icon={<AddRegular />}>Save &amp; Activate Farm</Button>
            </form>
          </Card>

          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--slate">
              <span>Registered Farms Directory</span>
              <Badge appearance="filled" color="informative">Active: {activeFarm.name}</Badge>
            </div>
            <div className="record-list">
              {farms.map((farm) => (
                <Card key={farm.id} className="record-row">
                  <div className="record-row__main">
                    <strong>{farm.name}</strong>
                    <Caption1>{farm.location} · {farm.ownership} · {farm.farmType}</Caption1>
                    <Caption1>Owner: {farm.ownerName} · Registered: {farm.createdAt}</Caption1>
                  </div>
                  <Button
                    appearance={farm.id === activeFarm.id ? 'secondary' : 'primary'}
                    disabled={farm.id === activeFarm.id}
                    onClick={() => {
                      dispatch({ type: 'set-active-farm', farmId: farm.id, farmName: farm.name });
                      setFeedback(`Activated "${farm.name}" workspace.`);
                    }}
                  >
                    {farm.id === activeFarm.id ? 'Active Farm' : 'Switch to Farm'}
                  </Button>
                </Card>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* 2. POULTRY HOUSES */}
      {activeSection === 'houses' ? (
        <div className="content-grid content-grid--two">
          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--green">
              <span>Register Poultry House ({activeFarm.name})</span>
            </div>
            <form className="page-form" onSubmit={handleAddHouse}>
              <Field label="House / Pen Name" required>
                <Input value={houseName} onChange={(_, d) => setHouseName(d.value)} placeholder="e.g. House 4" />
              </Field>
              <Field label="Housing System">
                <Select value={houseType} onChange={(_, d) => setHouseType(d.value)}>
                  <option value="Deep litter">Deep litter</option>
                  <option value="Cage-free layer">Cage-free layer</option>
                  <option value="Brooder unit">Brooder unit</option>
                  <option value="Grower house">Grower house</option>
                </Select>
              </Field>
              <Field label="Bird Capacity" required>
                <Input type="number" min={10} value={houseCap} onChange={(_, d) => setHouseCap(d.value)} />
              </Field>
              <Button type="submit" appearance="primary" icon={<AddRegular />}>Add Poultry House</Button>
            </form>
          </Card>

          <Card className="gov-table-card">
            <div className="gov-table-toolbar"><span className="gov-table-title">POULTRY HOUSES ({farmHouses.length})</span></div>
            <div className="gov-table-scroll">
              <table className="gov-table">
                <thead><tr><th>HOUSE</th><th>SYSTEM</th><th>CAPACITY</th><th>ASSIGNED FLOCK</th><th>STATUS</th></tr></thead>
                <tbody>
                  {farmHouses.map((h) => (
                    <tr key={h.id}>
                      <td><strong>{h.name}</strong></td>
                      <td>{h.type}</td>
                      <td>{h.capacity} birds</td>
                      <td>{h.flockId || 'Unassigned'}</td>
                      <td><Badge color={h.maintenanceStatus === 'Needs attention' ? 'warning' : 'success'}>{h.maintenanceStatus}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {/* 3. FLOCK MANAGEMENT */}
      {activeSection === 'flocks' ? (
        <div className="content-grid content-grid--two">
          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--green">
              <span>Stock New Flock ({activeFarm.name})</span>
            </div>
            <form className="page-form" onSubmit={handleAddFlock}>
              <Field label="Breed" required>
                <Input value={flockBreed} onChange={(_, d) => setFlockBreed(d.value)} placeholder="e.g. ISA Brown or Kuroiler" />
              </Field>
              <div className="filters-row">
                <Field label="Number of Birds" required>
                  <Input type="number" min={1} value={flockCount} onChange={(_, d) => setFlockCount(d.value)} placeholder="e.g. 500" />
                </Field>
                <Field label="Age (Weeks)" required>
                  <Input type="number" min={0} value={flockAgeWeeks} onChange={(_, d) => setFlockAgeWeeks(d.value)} />
                </Field>
              </div>
              <div className="filters-row">
                <Field label="Stocking Date" required>
                  <Input type="date" value={flockStockDate} onChange={(_, d) => setFlockStockDate(d.value)} />
                </Field>
                <Field label="Production Type">
                  <Dropdown value={flockProdType} selectedOptions={[flockProdType]} onOptionSelect={(_, d) => { if (d.optionValue) setFlockProdType(d.optionValue as NonNullable<Flock['productionType']>); }}>
                    {PRODUCTION_TYPES.map((pt) => <Option key={pt} value={pt} text={pt}>{pt}</Option>)}
                  </Dropdown>
                </Field>
              </div>
              <Field label="Poultry House">
                <Select value={flockHouse} onChange={(_, d) => setFlockHouse(d.value)}>
                  {farmHouses.map((h) => <option key={h.id} value={h.name}>{h.name}</option>)}
                </Select>
              </Field>
              <Button type="submit" appearance="primary" icon={<AddRegular />}>Add Flock</Button>
            </form>
          </Card>

          <Card className="gov-table-card">
            <div className="gov-table-toolbar"><span className="gov-table-title">ACTIVE FLOCKS ({farmFlocks.length})</span></div>
            <div className="gov-table-scroll">
              <table className="gov-table">
                <thead><tr><th>FLOCK</th><th>BREED / TYPE</th><th>BIRDS</th><th>AGE / STOCKED</th><th>ACTION</th></tr></thead>
                <tbody>
                  {farmFlocks.map((f) => (
                    <tr key={f.id}>
                      <td><strong>{f.id}</strong><br /><Caption1>{f.house}</Caption1></td>
                      <td>{f.breed}<br /><Caption1>{f.productionType ?? 'Layer'}</Caption1></td>
                      <td><strong>{f.birds.toLocaleString()}</strong><br /><Caption1>Mort: {f.mortality ?? 0}</Caption1></td>
                      <td>{f.ageWeeks ?? '—'} wks<br /><Caption1>{f.stockingDate ?? '—'}</Caption1></td>
                      <td>
                        <Button size="small" appearance="secondary" onClick={() => archiveFlockToHistory(f)}>
                          Complete Cycle
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {/* 4. FARM RECORDS (Feed, Water, Mortality, Health Observations) */}
      {activeSection === 'records' ? (
        <div className="content-grid content-grid--two">
          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--orange">
              <span>Log Daily Farm Record</span>
            </div>
            <form className="page-form" onSubmit={handleAddDailyRecord}>
              <div className="filters-row">
                <Field label="Poultry House">
                  <Select value={recHouseId} onChange={(_, d) => setRecHouseId(d.value)}>
                    {farmHouses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                  </Select>
                </Field>
                <Field label="Flock">
                  <Select value={recFlockId} onChange={(_, d) => setRecFlockId(d.value)}>
                    {farmFlocks.map((f) => <option key={f.id} value={f.id}>{f.id} ({f.breed})</option>)}
                  </Select>
                </Field>
              </div>
              <div className="filters-row">
                <Field label="Feed Used (kg)" required>
                  <Input type="number" min={0} step="0.5" value={recFeedKg} onChange={(_, d) => setRecFeedKg(d.value)} />
                </Field>
                <Field label="Feed Ration">
                  <Select value={recFeedType} onChange={(_, d) => setRecFeedType(d.value as DailyFarmRecord['feedType'])}>
                    <option value="Starter">Starter</option>
                    <option value="Grower">Grower</option>
                    <option value="Layer">Layer</option>
                    <option value="Finisher">Finisher</option>
                  </Select>
                </Field>
              </div>
              <div className="filters-row">
                <Field label="Water Consumption (Liters)" required>
                  <Input type="number" min={0} value={recWaterL} onChange={(_, d) => setRecWaterL(d.value)} />
                </Field>
                <Field label="Daily Mortality Count">
                  <Input type="number" min={0} value={recMortality} onChange={(_, d) => setRecMortality(d.value)} />
                </Field>
              </div>
              <Field label="Health Observation">
                <Textarea value={recNote} onChange={(_, d) => setRecNote(d.value)} placeholder="Note droppings, respiratory sounds, appetite, or litter dryness..." />
              </Field>
              <Button type="submit" appearance="primary" icon={<CheckmarkRegular />}>Save Daily Record</Button>
            </form>
          </Card>

          <Card className="gov-table-card">
            <div className="gov-table-toolbar"><span className="gov-table-title">FEED, WATER &amp; HEALTH RECORDS ({farmRecords.length})</span></div>
            <div className="gov-table-scroll">
              <table className="gov-table">
                <thead><tr><th>HOUSE / FLOCK</th><th>FEED</th><th>WATER</th><th>MORTALITY</th><th>OBSERVATION</th></tr></thead>
                <tbody>
                  {farmRecords.map((rec) => (
                    <tr key={rec.id}>
                      <td><strong>{rec.houseName}</strong><br /><Caption1>{rec.flockId} · {rec.recordedAt}</Caption1></td>
                      <td>{rec.feedUsedKg} kg ({rec.feedType})</td>
                      <td>{rec.waterLiters} L</td>
                      <td>{rec.mortalityCount}</td>
                      <td>{rec.healthObservation}<br /><Caption1>By: {rec.recordedBy}</Caption1></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {/* 5. FARM MONITORING (Temp, Humidity, Water Levels) */}
      {activeSection === 'monitoring' ? (
        <div className="content-grid content-grid--two">
          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--blue">
              <span>Record Coop Environment &amp; Water Level</span>
            </div>
            <form className="page-form" onSubmit={handleSaveMonitoring}>
              <Field label="Select Poultry House">
                <Select value={monHouseId} onChange={(_, d) => setMonHouseId(d.value)}>
                  {farmHouses.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </Select>
              </Field>
              <div className="filters-row">
                <Field label="Temperature (°C)">
                  <Input type="number" step="0.5" value={monTemp} onChange={(_, d) => setMonTemp(d.value)} />
                </Field>
                <Field label="Humidity (%)">
                  <Input type="number" min={0} max={100} value={monHum} onChange={(_, d) => setMonHum(d.value)} />
                </Field>
              </div>
              <Field label="Water Tank / Drinker Level (%)">
                <Input type="number" min={0} max={100} value={monWater} onChange={(_, d) => setMonWater(d.value)} />
              </Field>
              <Button type="submit" appearance="primary">Update House Monitoring</Button>
            </form>
          </Card>

          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--green">
              <span>Live House Environment Gauges</span>
            </div>
            <div className="climate-cards-grid">
              {farmHouses.map((h) => (
                <Card key={h.id} className="content-card">
                  <div className="row-title">
                    <strong>{h.name}</strong>
                    <Badge color={h.temperature > 28 || h.humidity > 70 ? 'warning' : 'success'}>
                      {h.temperature > 28 || h.humidity > 70 ? 'Warm / Humid' : 'Optimal'}
                    </Badge>
                  </div>
                  <ClimateBar label="Temperature" value={h.temperature} max={40} unit="°C" warnAbove={28} />
                  <ClimateBar label="Humidity" value={h.humidity} max={100} unit="% RH" warnAbove={70} />
                  <ClimateBar label="Water Level" value={h.waterLevelPercent ?? 80} max={100} unit="%" warnAbove={99} />
                </Card>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {/* 6. STAFF MANAGEMENT */}
      {activeSection === 'staff' ? (
        <div className="content-grid content-grid--two">
          <Card className="content-card">
            <div className="panel-color-bar panel-color-bar--green">
              <span>Assign Staff to {activeFarm.name}</span>
            </div>
            <form className="page-form" onSubmit={handleAssignStaff}>
              <Field label="Worker / Manager Name" required>
                <Input value={staffName} onChange={(_, d) => setStaffName(d.value)} placeholder="e.g. Moses Kato" />
              </Field>
              <Field label="Farm Role">
                <Select value={staffRole} onChange={(_, d) => setStaffRole(d.value as 'Farm manager' | 'Worker')}>
                  <option value="Worker">Worker</option>
                  <option value="Farm manager">Farm manager</option>
                </Select>
              </Field>
              <Button type="submit" appearance="primary" icon={<AddRegular />}>Assign to Farm</Button>
            </form>
          </Card>

          <Card className="gov-table-card">
            <div className="gov-table-toolbar">
              <span className="gov-table-title">ASSIGNED FARM STAFF &amp; RBAC ACCOUNTS</span>
            </div>
            <div className="gov-table-scroll">
              <table className="gov-table">
                <thead><tr><th>NAME</th><th>ROLE</th><th>FARM SCOPE</th><th>STATUS</th></tr></thead>
                <tbody>
                  {users
                    .filter((u) => u.ownedFarmIds.includes(activeFarm.id) || u.assignedFarmIds.includes(activeFarm.id))
                    .map((u) => (
                      <tr key={u.userId}>
                        <td><strong>{u.fullName}</strong><br /><Caption1>{u.email}</Caption1></td>
                        <td>{ROLE_DEFINITIONS[u.activeRoleId].name}</td>
                        <td>{activeFarm.name}</td>
                        <td><Badge color="success">{u.status}</Badge></td>
                      </tr>
                    ))}
                  {state.extension.users.map((lu) => (
                    <tr key={lu.id}>
                      <td><strong>{lu.name}</strong></td>
                      <td>{lu.role}</td>
                      <td>{activeFarm.name}</td>
                      <td><Badge color="informative">{lu.status}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      ) : null}

      {/* 7. FARM PERFORMANCE */}
      {activeSection === 'performance' ? (
        <div className="page-stack">
          <div className="content-grid content-grid--two">
            <Card className="content-card">
              <div className="panel-color-bar panel-color-bar--green">
                <span>Flock Population vs Feed Consumed</span>
              </div>
              <GroupedDualBarChart
                title="Flock vs Feed Intake"
                primaryLabel="Birds"
                secondaryLabel="Target Index"
                data={farmFlocks.map((f) => ({
                  label: f.id,
                  primary: f.birds,
                  secondary: f.targetPercent * 3,
                }))}
              />
            </Card>
            <Card className="content-card">
              <div className="panel-color-bar panel-color-bar--blue">
                <span>Lay Target &amp; Production Trend</span>
              </div>
              <TrendAreaChart
                title="Production target by flock"
                unit="%"
                points={farmFlocks.map((f) => ({ label: f.house, value: f.targetPercent }))}
              />
            </Card>
          </div>
          <Card className="fm-summary-bar">
            <Body1><strong>Operational Accountability:</strong> Export or print verified flock performance for FLOCKORA Connect &amp; Agri-Credit lenders.</Body1>
            <div className="row-actions">
              <Button appearance="outline" onClick={() => window.print()}>Print Operational Report</Button>
              <Button appearance="primary" icon={<ArrowDownloadRegular />} onClick={exportFarmReport}>Export JSON Report</Button>
            </div>
          </Card>
        </div>
      ) : null}

      {/* 8. FARM HISTORY */}
      {activeSection === 'history' ? (
        <Card className="gov-table-card">
          <div className="gov-table-toolbar">
            <span className="gov-table-title">COMPLETED FLOCK CYCLES &amp; FARM HISTORY ({farmHistory.length})</span>
            <Button size="small" appearance="outline" onClick={() => switchSection('flocks')}>Archive Current Flock</Button>
          </div>
          <div className="gov-table-scroll">
            <table className="gov-table" aria-label="Completed flock cycle history">
              <thead>
                <tr>
                  <th>CYCLE / BREED</th>
                  <th>HOUSE &amp; TYPE</th>
                  <th>PLACED / HARVESTED</th>
                  <th>MORTALITY</th>
                  <th>AVG LAY / EGGS</th>
                  <th>DATES</th>
                  <th>OUTCOME</th>
                </tr>
              </thead>
              <tbody>
                {farmHistory.map((cycle) => (
                  <tr key={cycle.id}>
                    <td><strong>{cycle.breed}</strong><br /><Caption1>{cycle.id}</Caption1></td>
                    <td>{cycle.house}<br /><Caption1>{cycle.productionType}</Caption1></td>
                    <td>{cycle.birdsPlaced} → <strong>{cycle.harvestedCount}</strong></td>
                    <td>{cycle.mortalityCount}</td>
                    <td>{cycle.avgLayPercent}% · {cycle.eggsTotal.toLocaleString()} eggs</td>
                    <td>{cycle.startedAt} to {cycle.completedAt}</td>
                    <td>{cycle.outcomeNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      <ValueChainStrip />

      {/* Modal: Register New Farm */}
      <AppDialog
        open={regOpen}
        title="Register New Poultry Farm"
        description="Registered farms appear immediately across Computer Vision, LocalVoice, Herbal Network, and Connect."
        onClose={() => setRegOpen(false)}
        actions={null}
      >
        <form className="dialog-form" onSubmit={handleRegisterFarm}>
          <Field label="Farm Name" required>
            <Input value={regName} onChange={(_, d) => setRegName(d.value)} placeholder="e.g. Mukono Layers Farm" />
          </Field>
          <Field label="Location / District" required>
            <Input value={regLocation} onChange={(_, d) => setRegLocation(d.value)} placeholder="e.g. Mukono District" />
          </Field>
          <Field label="Ownership">
            <Dropdown value={regOwnership} selectedOptions={[regOwnership]} onOptionSelect={(_, d) => { if (d.optionValue) setRegOwnership(d.optionValue as RegisteredFarm['ownership']); }}>
              {FARM_OWNERSHIP_OPTIONS.map((opt) => <Option key={opt} value={opt} text={opt}>{opt}</Option>)}
            </Dropdown>
          </Field>
          <Field label="Farm Type">
            <Dropdown value={regType} selectedOptions={[regType]} onOptionSelect={(_, d) => { if (d.optionValue) setRegType(d.optionValue as RegisteredFarm['farmType']); }}>
              {FARM_TYPE_OPTIONS.map((opt) => <Option key={opt} value={opt} text={opt}>{opt}</Option>)}
            </Dropdown>
          </Field>
          <div className="dialog-actions">
            <Button appearance="secondary" type="button" onClick={() => setRegOpen(false)}>Cancel</Button>
            <Button appearance="primary" type="submit">Register Farm</Button>
          </div>
        </form>
      </AppDialog>
    </div>
  );
}
