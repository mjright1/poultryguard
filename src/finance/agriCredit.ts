import type {
  AgriCreditState,
  AssetMonitoringReport,
  BiologicalCollateralCertificate,
  EmergencyNeedCategory,
  FarmState,
  ValuationRules,
} from '../api/types';
import { computeSha256Hex } from '../cloud/huaweiAdapters';
import { makeRecordId } from '../utils/records';

export interface TrustScoreBreakdown {
  score: number;
  components: Array<{
    label: string;
    points: number;
    maxPoints: number;
    detail: string;
  }>;
}

export const DEFAULT_VALUATION_RULES: ValuationRules = {
  layerBirdUgx: 24000,
  broilerBirdUgx: 18000,
  dualPurposeBirdUgx: 21000,
  eggTrayUgx: 12000,
  healthAdjustmentFactor: 0.92,
};

export const SEED_AGRI_CREDIT: AgriCreditState = {
  certificates: [],
  applications: [],
  vouchers: [],
  redemptions: [],
  repayments: [],
  valuationRules: DEFAULT_VALUATION_RULES,
  monitoringReports: [],
};

export const EMERGENCY_CATEGORY_META: Record<
  EmergencyNeedCategory,
  { label: string; suggestedUgx: number; priority: 'Urgent (24-48h)' | 'High Priority' | 'Standard'; rationale: string }
> = {
  feed_shortage: {
    label: 'Poultry feed shortages',
    suggestedUgx: 450000,
    priority: 'Urgent (24-48h)',
    rationale: 'Prevents acute egg production collapse & cannibalism by bridging layer/broiler mash bags directly from verified feed suppliers.',
  },
  disease_outbreak: {
    label: 'Disease outbreaks',
    suggestedUgx: 380000,
    priority: 'Urgent (24-48h)',
    rationale: 'Covers immediate quarantine disinfectants, diagnostics, and veterinary response during suspected Newcastle/Gumboro/Coccidiosis threats.',
  },
  veterinary_expense: {
    label: 'Veterinary expenses',
    suggestedUgx: 220000,
    priority: 'High Priority',
    rationale: 'Funds licensed avian veterinary farm visits, post-mortem lab assays, and verified treatment prescriptions.',
  },
  vaccination_biosecurity: {
    label: 'Vaccination and biosecurity supplies',
    suggestedUgx: 260000,
    priority: 'High Priority',
    rationale: 'Secures cold-chain vaccines, footbath virucides, and house PPE before scheduled flock immunization windows.',
  },
  water_equipment_failure: {
    label: 'Water and equipment failures',
    suggestedUgx: 320000,
    priority: 'Urgent (24-48h)',
    rationale: 'Replaces failed nipple drinkers, solar water pumps, or brooder heaters flagged by low house water telemetry.',
  },
  other_emergency: {
    label: 'Other verified operational emergencies',
    suggestedUgx: 250000,
    priority: 'Standard',
    rationale: 'Assesses documented storm damage, predator barrier repair, or urgent cold-chain backup requirements.',
  },
};

export interface ValuationBreakdownResult {
  totalBirds: number;
  flockAssetUgx: number;
  eggInventoryUgx: number;
  adjustedAssetValueUgx: number;
  recommendedCredentialLimitUgx: number;
  methodologyNote: string;
}

export function computeBiologicalAssetValuation(
  state: FarmState,
  customRules?: ValuationRules,
): ValuationBreakdownResult {
  const rules = customRules ?? state.extension.agriCredit?.valuationRules ?? DEFAULT_VALUATION_RULES;
  let totalBirds = 0;
  let flockAssetUgx = 0;

  for (const flock of state.flocks) {
    totalBirds += flock.birds;
    const isBroiler = flock.productionType?.toLowerCase().includes('broiler') || flock.breed.toLowerCase().includes('broiler');
    const isLayer = flock.productionType?.toLowerCase().includes('layer') || flock.breed.toLowerCase().includes('layer');
    const rate = isBroiler ? rules.broilerBirdUgx : isLayer ? rules.layerBirdUgx : rules.dualPurposeBirdUgx;
    flockAssetUgx += flock.birds * rate;
  }

  const totalEggs = state.eggs.reduce((sum, e) => sum + e.count, 0);
  const eggTrays = totalEggs / 30;
  const eggInventoryUgx = Math.round(eggTrays * rules.eggTrayUgx);

  const healthyCount = state.flocks.filter((f) => f.health === 'Healthy').length;
  const healthRatio = state.flocks.length > 0 ? healthyCount / state.flocks.length : 1;
  const effectiveFactor = Number((rules.healthAdjustmentFactor * (0.75 + 0.25 * healthRatio)).toFixed(2));
  const adjustedAssetValueUgx = Math.round((flockAssetUgx + eggInventoryUgx) * effectiveFactor);

  // Prudent 25%–35% seasonal working-capital credential ratio based on Trust Score (capped sustainably)
  const trust = calculateTrustScore(state);
  const ratio = 0.2 + (trust.score / 100) * 0.15;
  const recommendedCredentialLimitUgx = Math.max(
    100000,
    Math.min(5000000, Math.round((adjustedAssetValueUgx * ratio) / 10000) * 10000),
  );

  return {
    totalBirds,
    flockAssetUgx,
    eggInventoryUgx,
    adjustedAssetValueUgx,
    recommendedCredentialLimitUgx,
    methodologyNote: `Configurable rules: Layer UGX ${rules.layerBirdUgx.toLocaleString()}/bird, Broiler UGX ${rules.broilerBirdUgx.toLocaleString()}/bird, Dual UGX ${rules.dualPurposeBirdUgx.toLocaleString()}/bird, Egg tray UGX ${rules.eggTrayUgx.toLocaleString()} × health factor ${effectiveFactor}.`,
  };
}

export function assessEmergencySupport(state: FarmState, category: EmergencyNeedCategory) {
  const meta = EMERGENCY_CATEGORY_META[category];
  const trust = calculateTrustScore(state);
  const totalBirds = state.flocks.reduce((sum, f) => sum + f.birds, 0);
  const openAlerts = state.extension.alerts.filter((a) => a.status === 'Open').length;
  const lowWaterHouses = state.extension.houses.filter((h) => (h.waterLevelPercent ?? 80) <= 35).length;

  const scaleFactor = Math.max(0.6, Math.min(2.2, totalBirds / 900 || 1));
  const estimatedSupportUgx = Math.round((meta.suggestedUgx * scaleFactor) / 10000) * 10000;

  return {
    categoryLabel: meta.label,
    priority: meta.priority,
    estimatedSupportUgx,
    rationale: meta.rationale,
    farmReadinessSummary: `Trust Score ${trust.score}/100 · ${totalBirds.toLocaleString()} active birds · ${openAlerts} open farm alert(s)${lowWaterHouses > 0 ? ` · ${lowWaterHouses} low-water house(s)` : ''}. Referred for independent SACCO/Bank decision.`,
  };
}

export function generateAssetMonitoringReport(
  state: FarmState,
  params: {
    certificateId: string;
    loanApplicationId?: string;
    institutionName: string;
    scheduledDate?: string;
    simulateMissingFeed?: boolean;
  },
): AssetMonitoringReport {
  const manualBirdsRecorded = state.flocks.reduce((sum, f) => sum + f.birds, 0);
  const visionSessions = state.extension.visionSessions ?? [];
  const latestFlockVision = visionSessions.find((v) => v.mode === 'flock_vision');
  const cvBirdsDetected = params.simulateMissingFeed
    ? null
    : latestFlockVision
      ? (latestFlockVision.reviewedCount ?? latestFlockVision.originalDetectedCount)
      : state.captures[0]?.suggestedCount ?? null;

  const eggsInWindow = state.eggs.reduce((sum, b) => sum + b.count, 0);
  const mortalityReported = state.flocks.reduce((sum, f) => sum + (f.mortality ?? 0), 0);

  let varianceFlag: AssetMonitoringReport['varianceFlag'] = 'Normal';
  let flagDetail = 'Digital flock records, egg production, and facility check align within expected tolerance.';

  if (cvBirdsDetected === null) {
    varianceFlag = 'Needs Verification (Missing Feed)';
    flagDetail =
      'Recent camera/CV bird count feed is missing or awaiting capture. Missing imagery is flagged for verification only and NEVER treated as proof that poultry assets disappeared.';
  } else if (manualBirdsRecorded > 0 && Math.abs(manualBirdsRecorded - cvBirdsDetected) / manualBirdsRecorded > 0.15) {
    varianceFlag = 'Significant Drop Flagged';
    flagDetail = `Detected vs recorded variance (${cvBirdsDetected} CV vs ${manualBirdsRecorded} manual) exceeds 15% threshold. Flagged for farmer & SACCO field follow-up.`;
  } else if (mortalityReported > Math.max(25, manualBirdsRecorded * 0.05)) {
    varianceFlag = 'Significant Drop Flagged';
    flagDetail = `Elevated cumulative mortality (${mortalityReported} birds) requires biosecurity & lender monitoring review.`;
  }

  const today = new Date().toISOString().slice(0, 10);
  return {
    id: makeRecordId('MON-RPT').toUpperCase(),
    loanApplicationId: params.loanApplicationId,
    certificateId: params.certificateId,
    farmName: state.settings.farmName,
    institutionName: params.institutionName,
    scheduledDate: params.scheduledDate ?? today,
    generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    monitoringWindowOpen: true,
    evidenceSources: {
      satelliteStructureNote:
        'Simulated GIS perimeter & poultry-house roof structure check (Kampala / Fort Portal corridor). Satellite imagery checks farm structures only — it cannot count birds or eggs inside houses.',
      satelliteMode: params.simulateMissingFeed ? 'Missing' : 'Simulated GIS Perimeter Check',
      cvBirdsDetected,
      manualBirdsRecorded,
      eggsInWindow,
      mortalityReported,
    },
    varianceFlag,
    flagDetail,
    dataTruthfulnessNote:
      'Distinguishes detected CV counts, manually logged records, and simulated GIS structure checks. Missing images/feeds are flagged for verification only.',
    sharedWithInstitution: true,
  };
}

export interface FccApprovedInputItem {
  id: string;
  title: string;
  supplierName: string;
  category: 'Feeds' | 'Day-Old Chicks' | 'Vaccines & Medicine' | 'Equipment';
  voucherCategory: 'feed_input' | 'day_old_chicks';
  unitPriceUgx: number;
  unitLabel: string;
}

export const FCC_APPROVED_INPUTS: FccApprovedInputItem[] = [
  {
    id: 'fcc-feed-layer',
    title: 'Feed Purchase · Layer Concentrate Mash (50 kg)',
    supplierName: 'AgriFeed Uganda (Approved Supplier)',
    category: 'Feeds',
    voucherCategory: 'feed_input',
    unitPriceUgx: 150000,
    unitLabel: '3 bags bundle',
  },
  {
    id: 'fcc-feed-starter',
    title: 'Broiler Starter Crumble Ration (50 kg)',
    supplierName: 'AgriFeed Uganda (Approved Supplier)',
    category: 'Feeds',
    voucherCategory: 'feed_input',
    unitPriceUgx: 118000,
    unitLabel: 'bag',
  },
  {
    id: 'fcc-med-vaccine',
    title: 'Newcastle + Gumboro Cold-Chain Vaccine Kit',
    supplierName: 'Kampala Vet Bio-Inputs (Approved)',
    category: 'Vaccines & Medicine',
    voucherCategory: 'feed_input',
    unitPriceUgx: 65000,
    unitLabel: '1,000 doses',
  },
  {
    id: 'fcc-chicks-kuroiler',
    title: 'Vaccinated Kuroiler Day-Old Chicks (100 batch)',
    supplierName: 'Victoria Hatcheries Ltd (Approved)',
    category: 'Day-Old Chicks',
    voucherCategory: 'day_old_chicks',
    unitPriceUgx: 240000,
    unitLabel: '100 chicks',
  },
];

export interface FccWalletSummary {
  trustScore: number;
  estimatedLimitFcc: number;
  activeApprovedLimitFcc: number;
  totalSpentFcc: number;
  totalRepaidFcc: number;
  outstandingCreditUsedFcc: number;
  remainingCreditFcc: number;
  repaymentStatus: 'On Track' | 'Cleared' | 'Pending Review' | 'Ready to Apply';
}

/**
 * Computes transparent Flockora Credit Coin (FCC) eligibility & wallet balances (1 FCC = UGX 1 of Credit).
 */
export function calculateFccWalletSummary(state: FarmState): FccWalletSummary {
  const { score } = calculateTrustScore(state);
  const totalBirds = state.flocks.reduce((sum, f) => sum + f.birds, 0);
  const rawEstimate = (totalBirds * 300) + (score * 2500);
  const estimatedLimitFcc = Math.max(100000, Math.min(2500000, Math.round(rawEstimate / 10000) * 10000));

  const credit = state.extension.agriCredit ?? SEED_AGRI_CREDIT;
  const activeVouchers = credit.vouchers.filter((v) => v.status === 'Active' || v.status === 'Redeemed');
  const activeApprovedLimitFcc = activeVouchers.reduce((sum, v) => sum + v.totalAmountUgx, 0);
  const totalSpentFcc = credit.redemptions.reduce((sum, r) => sum + r.amountUgx, 0);
  const totalRepaidFcc = (credit.repayments ?? []).reduce((sum, r) => sum + r.amountUgx, 0);
  const outstandingCreditUsedFcc = Math.max(0, totalSpentFcc - totalRepaidFcc);
  const remainingCreditFcc =
    activeVouchers.length > 0
      ? credit.vouchers.reduce((sum, v) => sum + v.remainingAmountUgx, 0)
      : estimatedLimitFcc;

  let repaymentStatus: FccWalletSummary['repaymentStatus'] = 'Ready to Apply';
  if (totalSpentFcc > 0 && outstandingCreditUsedFcc === 0) {
    repaymentStatus = 'Cleared';
  } else if (activeApprovedLimitFcc > 0) {
    repaymentStatus = 'On Track';
  } else if (credit.applications.some((a) => a.status === 'Pending independent assessment')) {
    repaymentStatus = 'Pending Review';
  }

  return {
    trustScore: score,
    estimatedLimitFcc,
    activeApprovedLimitFcc,
    totalSpentFcc,
    totalRepaidFcc,
    outstandingCreditUsedFcc,
    remainingCreditFcc,
    repaymentStatus,
  };
}

/**
 * Deterministic FLOCKORA Trust Score (0–100) derived transparently from current FarmState records.
 */
export function calculateTrustScore(state: FarmState): TrustScoreBreakdown {
  const totalFlocks = state.flocks.length;
  const healthyFlocks = state.flocks.filter((f) => f.health === 'Healthy').length;
  const flockPoints = totalFlocks > 0 ? Math.round((healthyFlocks / totalFlocks) * 25) : 0;

  const totalEggs = state.eggs.length;
  const reconciledEggs = state.eggs.filter((e) => e.status === 'Reconciled').length;
  const avgQuality = totalEggs > 0
    ? state.eggs.reduce((sum, e) => sum + e.qualityPercent, 0) / totalEggs
    : 0;
  const eggPoints = totalEggs > 0
    ? Math.round(((reconciledEggs / totalEggs) * 15) + ((avgQuality / 100) * 10))
    : 0;

  const houses = state.extension.houses;
  const stableHouses = houses.filter((h) => h.temperature >= 18 && h.temperature <= 30 && h.humidity <= 75).length;
  const envPoints = houses.length > 0 ? Math.round((stableHouses / houses.length) * 20) : 0;

  const totalCaptures = state.captures.length + (state.extension.visionSessions?.length ?? 0);
  const reviewedCaptures =
    state.captures.filter((c) => c.reviewed).length
    + (state.extension.visionSessions?.filter((v) => v.reviewedCount !== null).length ?? 0);
  const visionPoints = totalCaptures > 0 ? Math.round((reviewedCaptures / totalCaptures) * 15) : 10;

  const marketPoints = state.extension.buyers.length > 0 ? 15 : 0;

  const score = Math.min(100, flockPoints + eggPoints + envPoints + visionPoints + marketPoints);

  return {
    score,
    components: [
      {
        label: 'Flock health & survival records',
        points: flockPoints,
        maxPoints: 25,
        detail: `${healthyFlocks}/${totalFlocks} flocks recorded healthy`,
      },
      {
        label: 'Egg ledger reconciliation & quality',
        points: eggPoints,
        maxPoints: 25,
        detail: `${reconciledEggs}/${totalEggs} batches reconciled · ${Math.round(avgQuality)}% avg quality`,
      },
      {
        label: 'Coop environmental stability',
        points: envPoints,
        maxPoints: 20,
        detail: `${stableHouses}/${houses.length} houses within target climate range`,
      },
      {
        label: 'Human-verified CV & capture accountability',
        points: visionPoints,
        maxPoints: 15,
        detail: totalCaptures > 0 ? `${reviewedCaptures}/${totalCaptures} captures verified` : 'Baseline local records active',
      },
      {
        label: 'Buyer offtake & traceability readiness',
        points: marketPoints,
        maxPoints: 15,
        detail: `${state.extension.buyers.length} regional buyer profiles indexed`,
      },
    ],
  };
}

export async function mintBiologicalCollateralCertificate(
  state: FarmState,
): Promise<BiologicalCollateralCertificate> {
  const { score } = calculateTrustScore(state);
  const totalBirds = state.flocks.reduce((sum, f) => sum + f.birds, 0);
  const issuedAt = new Date().toISOString();
  const payload = JSON.stringify({
    farmName: state.settings.farmName,
    farmerName: state.settings.profileName,
    totalBirds,
    flockIds: state.flocks.map((f) => f.id),
    trustScore: score,
    issuedAt,
  });
  const sha256Digest = await computeSha256Hex(payload);
  const hasBcsEndpoint = Boolean((import.meta.env as Record<string, string | undefined>).VITE_HUAWEI_BCS_URL?.trim());

  return {
    id: makeRecordId('BCS-CERT').toUpperCase(),
    farmName: state.settings.farmName,
    farmerName: state.settings.profileName,
    totalBirds,
    flockCount: state.flocks.length,
    trustScore: score,
    sha256Digest,
    bcsMode: hasBcsEndpoint ? 'huawei-bcs-anchored' : 'local-sha256-fallback',
    issuedAt,
    status: 'Active',
  };
}
