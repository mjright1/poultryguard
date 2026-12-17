import type { AgriCreditState, BiologicalCollateralCertificate, FarmState } from '../api/types';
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

export const SEED_AGRI_CREDIT: AgriCreditState = {
  certificates: [],
  applications: [],
  vouchers: [],
  redemptions: [],
  repayments: [],
};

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
