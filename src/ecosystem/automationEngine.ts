import type { FarmState, Language } from '../api/types';
import { computeCircularMetrics, type CircularMetricsSnapshot } from '../circular/circularSeed';
import { computeFarmDiseaseRisk, SEED_DISEASE_REPORTS } from '../disease/diseaseSeed';
import { haversineKm } from '../geo/geoUtils';
import { calculateFccWalletSummary, computeBiologicalAssetValuation } from '../finance/agriCredit';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';

export interface NearbyRegisteredFarmNode {
  id: string;
  farmName: string;
  district: string;
  corridor: 'Kawempe-Kampala' | 'Fort Portal-Kabarole' | 'Mukono';
  latitude: number;
  longitude: number;
  birdCapacity: number;
}

export const REGIONAL_FARM_NODES: NearbyRegisteredFarmNode[] = [
  { id: 'node-nansana', farmName: 'Nansana Broiler Cluster', district: 'Wakiso', corridor: 'Kawempe-Kampala', latitude: 0.3605, longitude: 32.548, birdCapacity: 900 },
  { id: 'node-bwaise', farmName: 'Bwaise Grower Co-op', district: 'Kampala', corridor: 'Kawempe-Kampala', latitude: 0.352, longitude: 32.561, birdCapacity: 650 },
  { id: 'node-matugga', farmName: 'Matugga Layer Farm', district: 'Wakiso', corridor: 'Kawempe-Kampala', latitude: 0.435, longitude: 32.541, birdCapacity: 1400 },
  { id: 'node-mukono', farmName: 'Mukono Ridge Poultry', district: 'Mukono', corridor: 'Mukono', latitude: 0.3533, longitude: 32.7553, birdCapacity: 1100 },
  { id: 'node-bukuuku', farmName: 'Bukuuku Breeder Pen', district: 'Fort Portal / Kabarole', corridor: 'Fort Portal-Kabarole', latitude: 0.678, longitude: 30.281, birdCapacity: 820 },
  { id: 'node-rwenzori', farmName: 'Rwenzori Layer Hub', district: 'Fort Portal / Kabarole', corridor: 'Fort Portal-Kabarole', latitude: 0.665, longitude: 30.268, birdCapacity: 1200 },
];

export interface EcosystemAutomationSnapshot {
  refreshedAtLabel: string;
  module1Production: {
    totalBirds: number;
    totalEggs: number;
    cvSessionsCount: number;
    cvVerifiedBirdsEstimate: number;
    climateAlertsCount: number;
    latestFeedKg: number;
    statusLabel: string;
  };
  module2DiseaseAndCommunity: {
    riskScore: number;
    riskBand: string;
    anomalySignal: 'Normal Baseline' | 'Unusual Pattern Detected';
    anomalyReason: string;
    nearbyFarmsWithin10Km: Array<NearbyRegisteredFarmNode & { distanceKm: number }>;
    communityNotificationsSent: number;
    suspicionNotice: string;
  };
  module3HerbalAndLanguage: {
    activeLanguage: Language;
    approvedHerbsCount: number;
    recommendedSupportHerbs: Array<{ id: string; title: string; scientificName: string; region: string }>;
  };
  module4CreditCoin: {
    trustScore: number;
    valuationUgx: number;
    estimatedLimitFcc: number;
    availableFcc: number;
    monitoringReportsCount: number;
    consentGatedLabel: string;
  };
  module5CircularEconomy: CircularMetricsSnapshot;
}

/**
 * Computes a synchronized, continuous snapshot connecting all 5 FLOCKORA modules
 * directly from live FarmState so production updates propagate into disease risk,
 * nearby farm community alerts, multilingual herbal support, Credit Coin valuation,
 * and circular manure/biogas recovery calculations automatically.
 */
export function computeEcosystemAutomation(state: FarmState): EcosystemAutomationSnapshot {
  const flocks = state.flocks ?? [];
  const totalBirds = flocks.reduce((s, f) => s + Math.max(0, f.birds), 0);
  const totalEggs = (state.eggs ?? []).reduce((s, b) => s + Math.max(0, b.count), 0);
  const visionSessions = state.extension.visionSessions ?? [];
  const latestFlockVision = visionSessions.find((v) => v.mode === 'flock_vision');
  const cvVerifiedBirdsEstimate =
    latestFlockVision?.reviewedCount ??
    latestFlockVision?.originalDetectedCount ??
    state.captures[0]?.suggestedCount ??
    totalBirds;

  const climateAlertsCount = (state.extension.houses ?? []).filter(
    (h) => h.temperature >= 29 || h.humidity >= 70 || (h.waterLevelPercent ?? 100) <= 45,
  ).length;
  const latestFeedKg = (state.extension.dailyFarmRecords ?? []).reduce((s, r) => s + r.feedUsedKg, 0);

  // Determine active farm coordinates (supports Fort Portal pilot or Kawempe origin)
  const activeFarmName = state.settings.farmName.toLowerCase();
  const isFortPortalFarm = activeFarmName.includes('kabarole') || activeFarmName.includes('fort portal');
  const originLat = isFortPortalFarm ? 0.671 : 0.3691;
  const originLng = isFortPortalFarm ? 30.275 : 32.5668;

  const diseaseReports = state.extension.diseaseReports ?? SEED_DISEASE_REPORTS;
  const risk = computeFarmDiseaseRisk(state, diseaseReports, originLat, originLng);
  const totalMortality = flocks.reduce((s, f) => s + (f.mortality ?? 0), 0);
  const mortalityPct = totalBirds > 0 ? (totalMortality / totalBirds) * 100 : 0;

  const anomalySignal: 'Normal Baseline' | 'Unusual Pattern Detected' =
    climateAlertsCount > 0 || mortalityPct >= 2 || risk.openAlertsCount > 0
      ? 'Unusual Pattern Detected'
      : 'Normal Baseline';

  const anomalyReason =
    anomalySignal === 'Unusual Pattern Detected'
      ? `Detected ${climateAlertsCount} house climate/water warning(s), ${totalMortality} logged mortality (${mortalityPct.toFixed(1)}%), and ${risk.openAlertsCount} open biosecurity alert(s).`
      : 'Production, house environment, and mortality trends remain within normal baseline.';

  const nearbyFarmsWithin10Km = REGIONAL_FARM_NODES.map((node) => ({
    ...node,
    distanceKm: Number(haversineKm(originLat, originLng, node.latitude, node.longitude).toFixed(1)),
  }))
    .filter((node) => node.distanceKm <= 25)
    .sort((a, b) => a.distanceKm - b.distanceKm);

  const herbal = state.extension.herbalNetwork ?? SEED_HERBAL_NETWORK;
  const approvedRecords = herbal.records.filter(
    (r) => r.reviewStatus === 'approved_for_educational_publication',
  );
  const langKey =
    state.settings.language === 'lg' || state.settings.language === 'nyn' || state.settings.language === 'ttj'
      ? state.settings.language
      : 'en';

  const recommendedSupportHerbs = approvedRecords.map((rec) => ({
    id: rec.id,
    title: rec.localNames[langKey] || rec.commonName,
    scientificName: rec.scientificName,
    region: rec.availabilityRegion ?? 'Uganda Pilot',
  }));

  const fcc = calculateFccWalletSummary(state);
  const valuation = computeBiologicalAssetValuation(state);
  const circular = computeCircularMetrics(state);

  return {
    refreshedAtLabel: 'Synced live from Farm Production Ledger',
    module1Production: {
      totalBirds,
      totalEggs,
      cvSessionsCount: visionSessions.length,
      cvVerifiedBirdsEstimate,
      climateAlertsCount,
      latestFeedKg,
      statusLabel: climateAlertsCount > 0 ? 'Climate Attention Needed' : 'Optimal & Streaming',
    },
    module2DiseaseAndCommunity: {
      riskScore: risk.farmRiskScore,
      riskBand: risk.farmRiskBand,
      anomalySignal,
      anomalyReason,
      nearbyFarmsWithin10Km,
      communityNotificationsSent: (state.extension.communityNotifications ?? []).length,
      suspicionNotice: 'Automated community alerts share preventive biosecurity advisories as suspected risks only until Vet verified.',
    },
    module3HerbalAndLanguage: {
      activeLanguage: state.settings.language,
      approvedHerbsCount: approvedRecords.length,
      recommendedSupportHerbs,
    },
    module4CreditCoin: {
      trustScore: fcc.trustScore,
      valuationUgx: valuation.adjustedAssetValueUgx,
      estimatedLimitFcc: fcc.estimatedLimitFcc,
      availableFcc: fcc.remainingCreditFcc,
      monitoringReportsCount: (state.extension.agriCredit?.monitoringReports ?? []).length,
      consentGatedLabel: 'Consent-controlled lender visibility · SACCOs & Banks approve independently',
    },
    module5CircularEconomy: circular,
  };
}
