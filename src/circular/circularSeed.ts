import type { CircularEconomyState, CommunityProtectionNotice, FarmState } from '../api/types';

export const SEED_CIRCULAR_ECONOMY: CircularEconomyState = {
  manureLogs: [
    {
      id: 'man-1',
      farmId: 'farm-kawempe-1',
      farmName: 'Kawempe Farm',
      houseName: 'House 1',
      flockCountSnapshot: 420,
      collectedKg: 94,
      moistureCategory: 'Solar-cured compost',
      destination: 'Fertilizer marketplace lot',
      recordedAt: 'Today · 08:40',
      notes: 'Deep-litter wood shavings + droppings turned for aerobic composting.',
    },
    {
      id: 'man-2',
      farmId: 'farm-kawempe-1',
      farmName: 'Kawempe Farm',
      houseName: 'House 3',
      flockCountSnapshot: 360,
      collectedKg: 82,
      moistureCategory: 'Fresh litter',
      destination: 'Biogas digester',
      recordedAt: 'Yesterday · 17:10',
      notes: 'Staged for small fixed-dome bio-slurry feedstock mixing.',
    },
  ],
  fertilizerListings: [
    {
      id: 'fert-1',
      title: 'Solar-Cured Poultry Litter Organic Compost (50 kg)',
      supplierFarm: 'Kawempe Farm · Verified Production Ledger',
      region: 'Kampala & Wakiso',
      bagWeightKg: 50,
      bagsAvailable: 18,
      pricePerBagUgx: 24000,
      npkEstimateNote: 'Indicative N-P-K 2.6-1.8-1.4 (untested batch lab assay; estimated from layer litter)',
      status: 'Available',
      createdAt: '2026-12-14',
    },
    {
      id: 'fert-2',
      title: 'Fort Portal Highland Coffee Mulch Poultry Blend (50 kg)',
      supplierFarm: 'Kabarole Demo Cluster',
      region: 'Fort Portal / Kabarole',
      bagWeightKg: 50,
      bagsAvailable: 12,
      pricePerBagUgx: 28000,
      npkEstimateNote: 'Aged 28-day cured deep litter blended for Arabica coffee & banana growers',
      status: 'Available',
      createdAt: '2026-12-15',
    },
  ],
  biogasAssessments: [],
  recoveryPartners: [
    {
      id: 'circ-partner-1',
      name: 'Wakiso GreenSoil Organics Co-op',
      category: 'Organic Fertilizer Aggregator',
      region: 'Kawempe & Wakiso',
      services: 'Collects solar-cured poultry litter bags for horticultural vegetable farmers.',
      contactNote: 'Starter pilot partner profile (demo terms until signed agreement)',
      verificationMode: 'Starter Pilot Partner (Simulated)',
    },
    {
      id: 'circ-partner-2',
      name: 'Rwenzori Bio-Energy & Digester Tech (Fort Portal)',
      category: 'Biogas EPC & Installer',
      region: 'Fort Portal / Kabarole',
      services: 'Installs 6–20 m³ fixed-dome & flexible-bag digesters for poultry brooder heating.',
      contactNote: 'Assesses daily litter moisture & gas yield before installation quote',
      verificationMode: 'Starter Pilot Partner (Simulated)',
    },
    {
      id: 'circ-partner-3',
      name: 'Kabarole Highland Coffee & Matooke Union',
      category: 'Horticulture Crop Buyer',
      region: 'Fort Portal & Western Uganda',
      services: 'Purchases pathogen-safe aged poultry manure compost via seasonal off-take.',
      contactNote: 'Requires 21-day minimum curing note before field application',
      verificationMode: 'Starter Pilot Partner (Simulated)',
    },
  ],
};

export const SEED_COMMUNITY_NOTIFICATIONS: CommunityProtectionNotice[] = [
  {
    id: 'comm-notif-1',
    title: 'Suspected Respiratory Watch · Biosecurity Footbath Reminder',
    originDistrict: 'Kampala / Kawempe',
    radiusKm: 5,
    notifiedFarmsCount: 3,
    nearbyFarmsPreview: ['Nansana Broiler Cluster', 'Bwaise Grower Co-op', 'Matugga Layer Farm'],
    severity: 'Elevated',
    verificationStatus: 'Suspected Risk (Unverified)',
    biosecurityAction: 'Enforce boot disinfection, pause visitor entry, and isolate coughing birds pending Vet exam.',
    createdAt: 'Today · 09:50',
  },
  {
    id: 'comm-notif-2',
    title: 'Fort Portal Pilot Corridor · Gumboro Vaccination Cold-Chain Check',
    originDistrict: 'Fort Portal / Kabarole',
    radiusKm: 25,
    notifiedFarmsCount: 4,
    nearbyFarmsPreview: ['Rwenzori Layer Hub', 'Bukuuku Breeder Pen', 'Karambi Poultry Group', 'Kijura Growers'],
    severity: 'Elevated',
    verificationStatus: 'Suspected Risk (Unverified)',
    biosecurityAction: 'Confirm IBD booster schedules with district Vet and audit dry litter moisture.',
    createdAt: '2026-12-15 · 10:15',
  },
];

export interface CircularMetricsSnapshot {
  totalBirds: number;
  estimatedDailyManureKg: number;
  estimatedMonthlyManureKg: number;
  compostDryYieldKgMonth: number;
  estimatedCompostBags50KgMonth: number;
  estimatedFertilizerRevenueUgxMonth: number;
  estimatedBiogasM3Day: number;
  recommendedDigesterM3: number;
  dailyBrooderHeatingHours: number;
  estimatedCharcoalSavedKgMonth: number;
  annualCo2eOffsetKg: number;
  loggedManureKg: number;
  opportunities: Array<{
    id: string;
    title: string;
    detail: string;
    impactLabel: string;
    priority: 'High Value' | 'Ready Now' | 'Advisory';
  }>;
  methodologyDisclosure: string;
}

/**
 * Estimates poultry manure generation, organic compost yield, and biogas energy potential
 * directly from live Module 1 flock counts & production logs.
 * Explicitly disclosed as transparent engineering estimates (not hardware digester meter telemetry).
 */
export function computeCircularMetrics(state: FarmState): CircularMetricsSnapshot {
  const flocks = state.flocks ?? [];
  const totalBirds = flocks.reduce((sum, f) => sum + Math.max(0, f.birds), 0);

  // Differentiate droppings factors transparently by bird production type
  const estimatedDailyManureKg = Number(
    flocks
      .reduce((sum, f) => {
        const coeff = f.productionType === 'Broiler' ? 0.095 : 0.115;
        return sum + Math.max(0, f.birds) * coeff;
      }, 0)
      .toFixed(1),
  );

  const estimatedMonthlyManureKg = Math.round(estimatedDailyManureKg * 30);
  // Cured poultry manure + bedding typically yields ~48% stable dry compost mass
  const compostDryYieldKgMonth = Math.round(estimatedMonthlyManureKg * 0.48);
  const estimatedCompostBags50KgMonth = Math.max(1, Math.round(compostDryYieldKgMonth / 50));
  const estimatedFertilizerRevenueUgxMonth = estimatedCompostBags50KgMonth * 24000;

  // Indicative anaerobic poultry droppings yield ~0.062 m3 biogas per kg fresh manure (at ~58-62% CH4)
  const estimatedBiogasM3Day = Number((estimatedDailyManureKg * 0.062).toFixed(2));
  const recommendedDigesterM3 = Math.max(4, Math.ceil((estimatedDailyManureKg * 2.5 * 30) / 1000));
  // 1 m3 biogas supports ~1.8 hours of standard poultry brooder infrared burner or cookstove
  const dailyBrooderHeatingHours = Number((estimatedBiogasM3Day * 1.8).toFixed(1));
  // Replaces roughly 1.1 kg fuel charcoal per m3 biogas across month
  const estimatedCharcoalSavedKgMonth = Math.round(estimatedBiogasM3Day * 30 * 1.1);
  const annualCo2eOffsetKg = Math.round(estimatedDailyManureKg * 365 * 0.18);

  const loggedManureKg = (state.extension.circularEconomy?.manureLogs ?? []).reduce(
    (sum, log) => sum + log.collectedKg,
    0,
  );

  const feedLoggedKg = (state.extension.dailyFarmRecords ?? []).reduce((sum, r) => sum + r.feedUsedKg, 0);

  const opportunities: CircularMetricsSnapshot['opportunities'] = [];
  if (estimatedCompostBags50KgMonth >= 10) {
    opportunities.push({
      id: 'opp-compost-lot',
      title: `Package ${estimatedCompostBags50KgMonth} Compost Bags (50 kg) / Month`,
      detail: `Your ${totalBirds.toLocaleString()} birds produce ~${estimatedDailyManureKg} kg/day droppings. Solar curing for 21 days unlocks ~UGX ${estimatedFertilizerRevenueUgxMonth.toLocaleString()}/month organic fertilizer revenue.`,
      impactLabel: `UGX ${estimatedFertilizerRevenueUgxMonth.toLocaleString()} / mo est.`,
      priority: 'High Value',
    });
  }
  if (estimatedBiogasM3Day >= 2.5) {
    opportunities.push({
      id: 'opp-biogas-brooder',
      title: `Install ${recommendedDigesterM3} m³ Digester for Brooder Heating & Clean Energy`,
      detail: `Generates ~${estimatedBiogasM3Day} m³/day biogas (${dailyBrooderHeatingHours} hrs/day brooder burner heat), reducing chick-warming charcoal use by ~${estimatedCharcoalSavedKgMonth} kg/month.`,
      impactLabel: `${estimatedBiogasM3Day} m³/day biogas`,
      priority: 'Ready Now',
    });
  }
  opportunities.push({
    id: 'opp-nutrient-loop',
    title: 'Nutrient Diversion & Litter Moisture Control',
    detail: `Coop litter harvesting (${feedLoggedKg} kg recent feed logged) cuts house ammonia odors and qualifies organic compost lots for horticulture crop buyers.`,
    impactLabel: `${annualCo2eOffsetKg.toLocaleString()} kg CO₂e/yr mitigated`,
    priority: 'Advisory',
  });

  return {
    totalBirds,
    estimatedDailyManureKg,
    estimatedMonthlyManureKg,
    compostDryYieldKgMonth,
    estimatedCompostBags50KgMonth,
    estimatedFertilizerRevenueUgxMonth,
    estimatedBiogasM3Day,
    recommendedDigesterM3,
    dailyBrooderHeatingHours,
    estimatedCharcoalSavedKgMonth,
    annualCo2eOffsetKg,
    loggedManureKg,
    opportunities,
    methodologyDisclosure:
      'Manure (0.095–0.115 kg/bird/day), compost (48% dry cured yield), and biogas (0.062 m³/kg fresh litter) values are engineering estimates derived from your live Module 1 flock counts — not physical gas-meter or lab NPK measurements.',
  };
}
