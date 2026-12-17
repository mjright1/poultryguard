import type { DiseaseReport, DiseaseSymptomCategory, FarmState } from '../api/types';
import { haversineKm } from '../geo/geoUtils';

export const SYMPTOM_CATEGORY_LABELS: Record<DiseaseSymptomCategory, string> = {
  respiratory_distress: 'Respiratory / Coughing & Gasping',
  digestive_bloody_droppings: 'Digestive / Bloody Droppings',
  neurological_lethargy: 'Neurological / Lethargy & Huddling',
  mortality_spike: 'Sudden Mortality Spike',
  production_drop: 'Sharp Feed & Egg Production Drop',
};

export const PREVENTIVE_GUIDANCE_BY_SYMPTOM: Record<DiseaseSymptomCategory, string[]> = {
  respiratory_distress: [
    'Isolate birds showing nasal discharge, sneezing, or open-mouth breathing into a separate quarantine pen.',
    'Check poultry house ammonia, litter moisture, and sidewall curtain ventilation immediately.',
    'Halt visitors and shared egg trays across houses; request a qualified vet respiratory swab exam.',
  ],
  digestive_bloody_droppings: [
    'Remove damp caked litter around bell drinkers immediately to break coccidia oocyst cycling.',
    'Provide clean drinking lines and isolate hunched birds showing bloody or watery droppings.',
    'Obtain laboratory fecal microscopy confirmation before administering anticoccidial or antibiotic therapy.',
  ],
  neurological_lethargy: [
    'Quarantine lethargic or twisted-neck birds immediately away from healthy batches.',
    'Verify Newcastle and Gumboro (IBD) vaccination dates and cold-chain storage logs with your District Veterinary Officer.',
    'Disinfect boots, crates, and feed scoops at house entry; await vet clinical confirmation.',
  ],
  mortality_spike: [
    'Record exact hourly mortality counts per house (watch specifically for Newcastle or Gumboro bursal signs) and safely contain carcasses away from scavengers.',
    'Suspend off-farm bird sales and external chick/feed vehicle entry until veterinary clearance.',
    'Arrange urgent post-mortem and tissue/swab sampling via a licensed veterinary clinic or laboratory.',
  ],
  production_drop: [
    'Audit daily feed intake (kg/bird), drinker water pressure, and light schedule consistency.',
    'Review recent heat/humidity spikes and check feed bags for mould or caking (aflatoxin risk).',
    'Inspect egg shells cleanly via Egg Vision and consult an avian specialist if drop persists >48 hours.',
  ],
};

export const SEED_DISEASE_REPORTS: DiseaseReport[] = [
  {
    id: 'dis-own-1',
    title: 'House 2 Morning Ammonia & Mild Bird Huddling',
    scope: 'own_farm',
    locationName: 'Kawempe Farm · House 2',
    district: 'Kampala / Kawempe',
    latitude: 0.3686,
    longitude: 32.5662,
    symptomCategory: 'respiratory_distress',
    observedSigns: 'Occasional morning sneezing near closed west vent curtain.',
    unusualBehavior: 'Mild bird huddling detected near south feeder row in early CV sample.',
    mortalityReported: 1,
    affectedBirds: 14,
    signalSources: ['Farm Observation', 'Coop Sensor', 'Computer Vision'],
    reporterOrg: 'Kawempe Farm Monitoring',
    consentToShareRegional: false,
    verificationStatus: 'suspected_unverified',
    warningLevel: 'Watch',
    radiusKm: 0.5,
    reportedAt: '2026-12-13 · 08:15',
  },
  {
    id: 'dis-reg-1',
    title: 'Suspected Respiratory Cluster Near Wakiso North Co-op',
    scope: 'regional_shared',
    locationName: 'Matugga–Wakiso Feed Corridor (Consented Anonymized Zone)',
    district: 'Wakiso North',
    latitude: 0.3915,
    longitude: 32.5485,
    symptomCategory: 'respiratory_distress',
    observedSigns: 'Neighbouring farm reported tracheal rales and reduced feed uptake.',
    unusualBehavior: 'Birds clustering along warm corners; elevated cough audio logged.',
    mortalityReported: 6,
    affectedBirds: 85,
    signalSources: ['Farm Observation', 'Coop Sensor'],
    reporterOrg: 'Wakiso Smallholder Collective (Anonymized Shared)',
    consentToShareRegional: true,
    verificationStatus: 'suspected_unverified',
    warningLevel: 'Elevated',
    radiusKm: 3.2,
    reportedAt: '2026-12-12 · 16:40',
  },
  {
    id: 'dis-reg-2',
    title: 'Confirmed Coccidiosis Outbreak Pattern (Brooder Corridor)',
    scope: 'regional_shared',
    locationName: 'Nansana Perimeter Sentinel Cluster',
    district: 'Wakiso / Kampala Border',
    latitude: 0.3545,
    longitude: 32.5435,
    symptomCategory: 'digestive_bloody_droppings',
    observedSigns: 'Laboratory fecal smear confirmed high Eimeria oocyst burden in grower pens.',
    unusualBehavior: 'Ruffled plumage and bloody droppings on damp litter.',
    mortalityReported: 18,
    affectedBirds: 140,
    signalSources: ['Veterinary Clinical', 'Lab Assay'],
    reporterOrg: 'Kampala Vet Services & Central Standards Lab',
    consentToShareRegional: true,
    verificationStatus: 'lab_confirmed',
    verifiedByVet: 'Dr. Sarah Kigozi (Reg. UG-VET-0442)',
    verifiedAt: '2026-12-12 · 19:05',
    warningLevel: 'Critical',
    radiusKm: 2.1,
    reportedAt: '2026-12-11 · 14:20',
  },
  {
    id: 'dis-reg-3',
    title: 'Post-Rain Layer Drop Inspection (Mukono Sentinel)',
    scope: 'regional_shared',
    locationName: 'Mukono District Poultry Hub',
    district: 'Mukono',
    latitude: 0.3533,
    longitude: 32.7553,
    symptomCategory: 'production_drop',
    observedSigns: 'Vet visit traced drop to feed humidity caking; negative for infectious viral agents.',
    unusualBehavior: 'Selective pecking at feeders without acute distress.',
    mortalityReported: 0,
    affectedBirds: 35,
    signalSources: ['Veterinary Clinical'],
    reporterOrg: 'Mukono Veterinary Extension Desk',
    consentToShareRegional: true,
    verificationStatus: 'vet_verified',
    verifiedByVet: 'Dr. M. Ssempijja (District Vet)',
    verifiedAt: '2026-12-12 · 11:30',
    warningLevel: 'Low',
    radiusKm: 1.5,
    reportedAt: '2026-12-10 · 09:50',
  },
  {
    id: 'dis-reg-4',
    title: 'Gumboro / Newcastle Sentinel Watch (Fort Portal Pilot Zone)',
    scope: 'regional_shared',
    locationName: 'Fort Portal – Kabarole Corridor (50-Farm Pilot Zone)',
    district: 'Fort Portal / Kabarole',
    latitude: 0.6710,
    longitude: 30.2750,
    symptomCategory: 'neurological_lethargy',
    observedSigns: 'Three starter grower pens in Kabarole reported huddling and wet droppings; cold-chain vaccine booster advised.',
    unusualBehavior: 'Young growers crowding corners near morning drinker lines.',
    mortalityReported: 5,
    affectedBirds: 60,
    signalSources: ['Farm Observation', 'Veterinary Clinical'],
    reporterOrg: 'Fort Portal / Kabarole District Vet Pilot Desk',
    consentToShareRegional: true,
    verificationStatus: 'suspected_unverified',
    warningLevel: 'Elevated',
    radiusKm: 5.0,
    reportedAt: '2026-12-15 · 09:20',
  },
];

export interface DiseaseIntelligenceSummary {
  farmRiskScore: number;
  farmRiskBand: 'Low Baseline' | 'Elevated Watch' | 'High Early-Warning Risk';
  flaggedFlocksCount: number;
  openAlertsCount: number;
  highHumidityHousesCount: number;
  unverifiedRegionalCount: number;
  verifiedThreatCount: number;
  nearestThreatKm: number | null;
  nearestThreatTitle: string | null;
}

export function computeFarmDiseaseRisk(
  state: FarmState,
  reports: DiseaseReport[],
  farmLat = 0.3691,
  farmLng = 32.5668,
): DiseaseIntelligenceSummary {
  const flaggedFlocksCount = state.flocks.filter((f) => f.health === 'Review').length;
  const openAlertsCount = state.extension.alerts.filter((a) => a.status === 'Open').length;
  const highHumidityHousesCount = state.extension.houses.filter((h) => {
    const hum = parseFloat(String(h.humidity).replace('%', ''));
    return !Number.isNaN(hum) && hum >= 72;
  }).length;

  const regional = reports.filter((r) => r.scope === 'regional_shared' && r.consentToShareRegional);
  const unverifiedRegionalCount = regional.filter((r) => r.verificationStatus === 'suspected_unverified').length;
  const verifiedThreatCount = regional.filter(
    (r) => r.verificationStatus === 'vet_verified' || r.verificationStatus === 'lab_confirmed',
  ).length;

  const nearest = regional
    .filter((r) => r.verificationStatus !== 'cleared_false_alarm')
    .map((r) => ({
      report: r,
      distKm: haversineKm(farmLat, farmLng, r.latitude, r.longitude),
    }))
    .sort((a, b) => a.distKm - b.distKm)[0];

  const nearestThreatKm = nearest ? nearest.distKm : null;
  const nearestThreatTitle = nearest ? nearest.report.title : null;

  let score = 15;
  score += flaggedFlocksCount * 20;
  score += openAlertsCount * 10;
  score += highHumidityHousesCount * 12;
  score += verifiedThreatCount * 12;
  if (nearestThreatKm !== null && nearestThreatKm <= 5) {
    score += 18;
  }
  score = Math.min(98, Math.max(5, score));

  const farmRiskBand: DiseaseIntelligenceSummary['farmRiskBand'] =
    score >= 65 ? 'High Early-Warning Risk' : score >= 38 ? 'Elevated Watch' : 'Low Baseline';

  return {
    farmRiskScore: score,
    farmRiskBand,
    flaggedFlocksCount,
    openAlertsCount,
    highHumidityHousesCount,
    unverifiedRegionalCount,
    verifiedThreatCount,
    nearestThreatKm,
    nearestThreatTitle,
  };
}
