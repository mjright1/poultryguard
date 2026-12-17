import type { FarmState, Language } from '../api/types';
import { computeEcosystemAutomation, type EcosystemAutomationSnapshot } from '../ecosystem/automationEngine';

export interface SmartProductionForecastPoint {
  label: string;
  projectedEggs: number;
  baselineEggs: number;
}

export interface SmartProductionAnalytics {
  totalBirds: number;
  cvEstimatedBirds: number;
  cvCountDelta: number;
  duplicateDetectionsPrevented: number;
  visionSessionsCount: number;
  flockMovementIndexPercent: number;
  flockMovementLabel: 'Active & Normal' | 'Crowding / Thermal Watch' | 'Low Baseline';
  eggsRecordedTotal: number;
  eggsToday: number;
  eggGrades: { large: number; medium: number; mixed: number };
  avgTargetLayPercent: number;
  estimatedDailyEggYield: number;
  sevenDayEggForecast: number;
  thirtyDayEggForecast: number;
  forecastSeries: SmartProductionForecastPoint[];
  avgHouseTempC: number;
  avgHouseHumidity: number;
  minWaterLevelPercent: number;
  ventilationAdvisory: 'Optimal Airflow' | 'Increase Ventilation / Cooling' | 'Check Drinkers';
  unusualChanges: string[];
  ecosystem: EcosystemAutomationSnapshot;
}

export const SMART_PRODUCTION_LOCALE: Record<
  'en' | 'lg' | 'nyn' | 'ttj',
  { bannerTitle: string; bannerNote: string; simWarning: string }
> = {
  en: {
    bannerTitle: 'Smart Poultry Production & Computer Vision (Page 1)',
    bannerNote: 'Streams live CV bird/egg counts, duplicate prevention, movement tracking, IoT climate controls, and egg forecasts automatically to Disease Intelligence, Herbal Knowledge, Credit Coin & Circular Economy.',
    simWarning: 'Simulated camera/sensor mode is clearly marked until physical RTSP cameras, Huawei IoTDA sensors & MindSpore servers are connected.',
  },
  lg: {
    bannerTitle: 'Okulunda Enkoko mu Magezi n’Ekifaananyi (Page 1)',
    bannerNote: 'Ebibalo by’enkoko, amagi, ebbugumu n’amazzi bitereka byonna ne bituuka ku Bulwadde, Eddagala ly’Obutonde, Credit Coin n’Okuddamu Okukozesa Ebisasiro.',
    simWarning: 'Ebipimo ebimu bya kugezesa okutuusa kamera za faamu ne IoTDA lwe binattibwako.',
  },
  nyn: {
    bannerTitle: 'Oburisa bw’Enkoko n’Ekishushani kya AI (Page 1)',
    bannerNote: 'Okubara enkoko, amagi, obushuhya n’amaizi nikyoreka ebirikwetengwa omu kurinda endwara, emitiri, Credit Coin hamu n’okukozesa ebyanda.',
    simWarning: 'Ebipimo ebimu nibyoreka okwegyesa okuhika obu kamera na sensa za IoTDA birikurabwaho.',
  },
  ttj: {
    bannerTitle: 'Okulunda Enkoko n’Amagezi ga Kompyuta (Page 1)',
    bannerNote: 'Okubara enkoko n’amahuri, okukuuma obushuhya n’amaizi bikwatagana butereera n’okuziyiza endwara, emiti ya bulyo, Credit Coin hamu n’okukozesa obusa.',
    simWarning: 'Ebicweeka ebimu by’okugezesa okuhika obu kamera na IoTDA birataaha omubukora.',
  },
};

export function resolveSmartProductionLocale(lang: Language) {
  if (lang === 'lg' || lang === 'nyn' || lang === 'ttj') return SMART_PRODUCTION_LOCALE[lang];
  return SMART_PRODUCTION_LOCALE.en;
}

/**
 * Computes integrated bird population, duplicate prevention, flock movement activity,
 * egg production forecasting, house environmental alerts, and cross-page evidence.
 */
export function computeSmartProductionAnalytics(state: FarmState): SmartProductionAnalytics {
  const flocks = state.flocks ?? [];
  const eggs = state.eggs ?? [];
  const houses = state.extension.houses ?? [];
  const sessions = state.extension.visionSessions ?? [];

  const totalBirds = flocks.reduce((sum, f) => sum + Math.max(0, f.birds), 0);
  const latestFlockSession = sessions.find((s) => s.mode === 'flock_vision');
  const cvEstimatedBirds =
    latestFlockSession?.reviewedCount ??
    latestFlockSession?.originalDetectedCount ??
    state.captures[0]?.suggestedCount ??
    totalBirds;
  const cvCountDelta = cvEstimatedBirds - totalBirds;

  const duplicateDetectionsPrevented = sessions.reduce(
    (sum, s) => sum + (s.duplicatePreventedCount ?? 0),
    0,
  );

  const avgHouseTempC = houses.length
    ? Number((houses.reduce((s, h) => s + h.temperature, 0) / houses.length).toFixed(1))
    : 26;
  const avgHouseHumidity = houses.length
    ? Math.round(houses.reduce((s, h) => s + h.humidity, 0) / houses.length)
    : 62;
  const minWaterLevelPercent = houses.length
    ? Math.min(...houses.map((h) => h.waterLevelPercent ?? 80))
    : 80;

  // Derive movement/activity index cleanly from temperature stress + mortality + CV variance
  const totalMortality = flocks.reduce((s, f) => s + (f.mortality ?? 0), 0);
  const mortalityPct = totalBirds > 0 ? (totalMortality / totalBirds) * 100 : 0;
  const thermalPenalty = avgHouseTempC >= 30 ? 18 : avgHouseTempC >= 28.5 ? 9 : 0;
  const waterPenalty = minWaterLevelPercent < 45 ? 14 : 0;
  const flockMovementIndexPercent = Math.max(
    42,
    Math.min(98, Math.round(92 - thermalPenalty - waterPenalty - mortalityPct * 2)),
  );
  const flockMovementLabel: SmartProductionAnalytics['flockMovementLabel'] =
    avgHouseTempC >= 29.5 || mortalityPct >= 2.5
      ? 'Crowding / Thermal Watch'
      : flockMovementIndexPercent < 65
        ? 'Low Baseline'
        : 'Active & Normal';

  const eggsRecordedTotal = eggs.reduce((s, b) => s + Math.max(0, b.count), 0);
  const eggsToday = eggs
    .filter((b) => b.collectedAt.startsWith('Today'))
    .reduce((s, b) => s + Math.max(0, b.count), 0);

  const eggGrades = {
    large: eggs.filter((b) => b.grade === 'Large').reduce((s, b) => s + b.count, 0),
    medium: eggs.filter((b) => b.grade === 'Medium').reduce((s, b) => s + b.count, 0),
    mixed: eggs.filter((b) => b.grade === 'Mixed').reduce((s, b) => s + b.count, 0),
  };

  const layerBirds = flocks
    .filter((f) => f.productionType !== 'Broiler')
    .reduce((s, f) => s + Math.max(0, f.birds), 0);
  const avgTargetLayPercent = flocks.length
    ? Math.round(flocks.reduce((s, f) => s + f.targetPercent, 0) / flocks.length)
    : 85;

  // Heat/humidity stress reduces expected lay efficiency transparently
  const envFactor = avgHouseTempC >= 30 || avgHouseHumidity >= 75 ? 0.91 : avgHouseTempC >= 28.5 ? 0.96 : 1.0;
  const rawDailyYield = Math.round(((layerBirds || totalBirds * 0.65) * (avgTargetLayPercent / 100)) * envFactor);
  const estimatedDailyEggYield = Math.max(eggsToday, Math.round(rawDailyYield * 0.35 + eggsToday * 0.65));

  const sevenDayEggForecast = estimatedDailyEggYield * 7;
  const thirtyDayEggForecast = estimatedDailyEggYield * 30;

  const forecastSeries: SmartProductionForecastPoint[] = Array.from({ length: 7 }, (_, i) => {
    const baseline = Math.round(rawDailyYield);
    const wave = Math.round(Math.sin(i * 0.9) * Math.max(4, estimatedDailyEggYield * 0.025));
    return {
      label: `Day ${i + 1}`,
      baselineEggs: baseline,
      projectedEggs: Math.max(0, estimatedDailyEggYield + wave),
    };
  });

  const ventilationAdvisory: SmartProductionAnalytics['ventilationAdvisory'] =
    avgHouseTempC >= 28.5 || avgHouseHumidity >= 70
      ? 'Increase Ventilation / Cooling'
      : minWaterLevelPercent < 45
        ? 'Check Drinkers'
        : 'Optimal Airflow';

  const unusualChanges: string[] = [];
  if (avgHouseTempC >= 28.5 || avgHouseHumidity >= 70) {
    unusualChanges.push(`House heat/humidity watch (${avgHouseTempC}°C avg, ${avgHouseHumidity}% RH) — fan automation advised.`);
  }
  if (minWaterLevelPercent < 55) {
    unusualChanges.push(`Minimum house drinker tank level at ${minWaterLevelPercent}% — inspect water line flow.`);
  }
  if (totalBirds > 0 && Math.abs(cvCountDelta) > Math.max(15, totalBirds * 0.12)) {
    unusualChanges.push(`CV detected count (${cvEstimatedBirds}) differs from flock ledger (${totalBirds}) by ${Math.abs(cvCountDelta)} birds.`);
  }
  if (mortalityPct >= 1.5) {
    unusualChanges.push(`Cumulative logged mortality at ${mortalityPct.toFixed(1)}% (${totalMortality} birds) — flagged to Disease Surveillance.`);
  }

  return {
    totalBirds,
    cvEstimatedBirds,
    cvCountDelta,
    duplicateDetectionsPrevented,
    visionSessionsCount: sessions.length,
    flockMovementIndexPercent,
    flockMovementLabel,
    eggsRecordedTotal,
    eggsToday,
    eggGrades,
    avgTargetLayPercent,
    estimatedDailyEggYield,
    sevenDayEggForecast,
    thirtyDayEggForecast,
    forecastSeries,
    avgHouseTempC,
    avgHouseHumidity,
    minWaterLevelPercent,
    ventilationAdvisory,
    unusualChanges,
    ecosystem: computeEcosystemAutomation(state),
  };
}
