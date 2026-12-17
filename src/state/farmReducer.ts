import type {
  AgriCreditApplication,
  AgriCreditVoucher,
  AssetMonitoringReport,
  AuditEvent,
  BiologicalCollateralCertificate,
  BiogasAssessmentRecord,
  CommunityProtectionNotice,
  CreditRepayment,
  DailyFarmRecord,
  DataAccessRequest,
  DeveloperApp,
  DeveloperLogEntry,
  Disclosure,
  DiseaseReport,
  DiseaseReportStatus,
  EggBatch,
  FarmSettings,
  FarmState,
  FarmExtensionState,
  FertilizerListing,
  Flock,
  FlockCycleHistory,
  HealthEvent,
  HerbalFarmerQuestion,
  HerbalKnowledgeRecord,
  HerbalProduct,
  HerbalResearchProject,
  HerbalReviewStatus,
  HerbalTeamProfile,
  InstitutionalOrg,
  InstitutionIntegrationStatus,
  InstitutionVerificationStatus,
  LocalUser,
  ManureBatchLog,
  MarketplaceListing,
  MarketplaceOrder,
  MarketplaceOrderStatus,
  PartnerRequest,
  RegisteredFarm,
  SyncItem,
  ValuationRules,
  VisionSession,
  VoucherRedemption,
} from '../api/types';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import { SEED_AGRI_CREDIT } from '../finance/agriCredit';
import { SEED_MARKETPLACE_STATE } from '../market/marketSeed';
import { SEED_DISEASE_REPORTS } from '../disease/diseaseSeed';
import { SEED_CIRCULAR_ECONOMY, SEED_COMMUNITY_NOTIFICATIONS } from '../circular/circularSeed';
import { hydrateExtensionState } from '../api/mockClient';

export type FarmAction =
  | { type: 'add-flock'; flock: Flock }
  | { type: 'add-egg'; batch: EggBatch; audit: AuditEvent }
  | { type: 'reconcile-egg'; batchId: string; audit: AuditEvent }
  | { type: 'add-health-event'; event: HealthEvent }
  | { type: 'correct-capture'; captureId: string; birds: number; audit: AuditEvent }
  | { type: 'add-vision-session'; session: VisionSession; audit: AuditEvent }
  | { type: 'review-vision-session'; sessionId: string; reviewedCount: number; reviewer: string; reviewedAt: string; applyToFlockId?: string; audit: AuditEvent }
  | { type: 'post-egg-vision-to-ledger'; sessionId: string; batch: EggBatch; audit: AuditEvent }
  | { type: 'upsert-herbal-profile'; profile: HerbalTeamProfile; audit: AuditEvent }
  | { type: 'add-herbal-record'; record: HerbalKnowledgeRecord; audit: AuditEvent }
  | { type: 'update-herbal-status'; recordId: string; reviewStatus: HerbalReviewStatus; reviewNotes?: string; audit: AuditEvent }
  | { type: 'add-herbal-research'; project: HerbalResearchProject; audit: AuditEvent }
  | { type: 'ask-herbal-question'; question: HerbalFarmerQuestion; audit: AuditEvent }
  | { type: 'answer-herbal-question'; questionId: string; response: string; respondedBy: string; respondedAt: string; audit: AuditEvent }
  | { type: 'add-herbal-product'; product: HerbalProduct; audit: AuditEvent }
  | { type: 'approve-herbal-product'; productId: string; approved: boolean; regulatoryStatus: HerbalProduct['regulatoryStatus']; audit: AuditEvent }
  | { type: 'inquire-herbal-product'; productId: string; audit: AuditEvent }
  | { type: 'register-organization'; organization: InstitutionalOrg; audit: AuditEvent }
  | { type: 'update-organization-status'; organizationId: string; verificationStatus: InstitutionVerificationStatus; integrationStatus: InstitutionIntegrationStatus; audit: AuditEvent }
  | { type: 'submit-access-request'; request: DataAccessRequest; audit: AuditEvent }
  | { type: 'decide-access-request'; requestId: string; decision: 'approved' | 'rejected'; disclosure?: Disclosure; decidedBy: string; decidedAt: string; audit: AuditEvent }
  | { type: 'register-developer-app'; app: DeveloperApp; log: DeveloperLogEntry; audit: AuditEvent }
  | { type: 'update-developer-app-status'; appId: string; status: DeveloperApp['status']; approvedScopes?: string[]; log: DeveloperLogEntry; audit: AuditEvent }
  | { type: 'mint-collateral-certificate'; certificate: BiologicalCollateralCertificate; audit: AuditEvent }
  | { type: 'submit-agri-credit-application'; application: AgriCreditApplication; audit: AuditEvent }
  | {
      type: 'decide-agri-credit-application';
      applicationId: string;
      decision: 'Approved' | 'Rejected';
      decidedBy: string;
      decidedAt: string;
      interestRatePercent?: number;
      nextMonitoringDate?: string;
      repaymentDueDate?: string;
      lenderConditions?: string;
      voucher?: AgriCreditVoucher;
      audit: AuditEvent;
    }
  | { type: 'redeem-agri-voucher'; voucherId: string; redemption: VoucherRedemption; audit: AuditEvent }
  | { type: 'repay-agri-credit'; repayment: CreditRepayment; audit: AuditEvent }
  | { type: 'update-valuation-rules'; rules: ValuationRules; audit: AuditEvent }
  | { type: 'generate-asset-monitoring-report'; report: AssetMonitoringReport; audit: AuditEvent }
  | { type: 'add-market-listing'; listing: MarketplaceListing; audit: AuditEvent }
  | {
      type: 'place-market-order';
      order: MarketplaceOrder;
      voucherRedemption?: VoucherRedemption;
      audit: AuditEvent;
    }
  | {
      type: 'update-market-order-status';
      orderId: string;
      status: MarketplaceOrderStatus;
      logisticsPartner?: string;
      updatedAt: string;
      audit: AuditEvent;
    }
  | { type: 'report-disease-case'; report: DiseaseReport; audit: AuditEvent }
  | {
      type: 'verify-disease-case';
      reportId: string;
      status: DiseaseReportStatus;
      verifiedByVet: string;
      verifiedAt: string;
      audit: AuditEvent;
    }
  | { type: 'grant-disclosure'; disclosure: Disclosure; audit: AuditEvent }
  | { type: 'revoke-disclosure'; disclosureId: string; audit: AuditEvent }
  | { type: 'add-audit'; audit: AuditEvent }
  | { type: 'complete-task'; taskId: string; audit: AuditEvent }
  | { type: 'enqueue'; item: SyncItem }
  | { type: 'resolve-conflict'; itemId: string; choice: 'keep-local' | 'keep-existing' | 'merge'; audit: AuditEvent }
  | { type: 'sync-queue'; audit: AuditEvent }
  | { type: 'set-offline'; offline: boolean }
  | { type: 'partner-request'; request: PartnerRequest; queueItem: SyncItem | null }
  | { type: 'update-settings'; settings: Partial<FarmSettings> }
  | { type: 'update-extension'; extension: FarmExtensionState; audit?: AuditEvent }
  | { type: 'set-active-farm'; farmId: string; farmName: string }
  | { type: 'register-farm'; farm: RegisteredFarm; audit: AuditEvent }
  | { type: 'add-farm-record'; record: DailyFarmRecord; audit: AuditEvent }
  | { type: 'update-house-monitoring'; houseId: string; temperature: number; humidity: number; waterLevelPercent: number; audit: AuditEvent }
  | { type: 'assign-farm-staff'; staff: LocalUser; audit: AuditEvent }
  | { type: 'complete-flock-cycle'; flockId: string; history: FlockCycleHistory; audit: AuditEvent }
  | { type: 'add-manure-log'; log: ManureBatchLog; audit: AuditEvent }
  | { type: 'publish-fertilizer-listing'; listing: FertilizerListing; audit: AuditEvent }
  | { type: 'record-biogas-assessment'; assessment: BiogasAssessmentRecord; audit: AuditEvent }
  | { type: 'send-community-protection-notice'; notice: CommunityProtectionNotice; audit: AuditEvent }
  | { type: 'hydrate-cloud-state'; snapshot: Partial<FarmState> }
  | { type: 'reset'; state: FarmState };

export function farmReducer(state: FarmState, action: FarmAction): FarmState {
  switch (action.type) {
    case 'add-flock':
      return { ...state, flocks: [...state.flocks, action.flock] };
    case 'add-egg':
      return { ...state, eggs: [action.batch, ...state.eggs], audit: [action.audit, ...state.audit] };
    case 'reconcile-egg':
      return {
        ...state,
        eggs: state.eggs.map((batch) => batch.id === action.batchId ? { ...batch, status: 'Reconciled' } : batch),
        audit: [action.audit, ...state.audit],
      };
    case 'add-health-event':
      return { ...state, healthEvents: [action.event, ...state.healthEvents] };
    case 'correct-capture':
      return {
        ...state,
        captures: state.captures.map((capture) => capture.id === action.captureId
          ? { ...capture, suggestedCount: action.birds, reviewed: true }
          : capture),
        flocks: state.flocks.map((flock) => {
          const capture = state.captures.find((item) => item.id === action.captureId);
          return capture?.flockId === flock.id ? { ...flock, birds: action.birds } : flock;
        }),
        audit: [action.audit, ...state.audit],
      };
    case 'add-vision-session': {
      const existing = state.extension.visionSessions ?? [];
      return {
        ...state,
        extension: {
          ...state.extension,
          visionSessions: [action.session, ...existing],
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'review-vision-session': {
      const existing = state.extension.visionSessions ?? [];
      return {
        ...state,
        flocks: action.applyToFlockId
          ? state.flocks.map((flock) =>
              flock.id === action.applyToFlockId ? { ...flock, birds: action.reviewedCount } : flock,
            )
          : state.flocks,
        extension: {
          ...state.extension,
          visionSessions: existing.map((session) =>
            session.id === action.sessionId
              ? {
                  ...session,
                  reviewedCount: action.reviewedCount,
                  reviewer: action.reviewer,
                  reviewedAt: action.reviewedAt,
                  processingStatus: 'reviewed',
                  statusMessage: `Reviewed by ${action.reviewer}: confirmed count ${action.reviewedCount}.`,
                }
              : session,
          ),
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'post-egg-vision-to-ledger': {
      const existing = state.extension.visionSessions ?? [];
      const target = existing.find((s) => s.id === action.sessionId);
      // Duplicate submission guard: never post the same Egg Vision session twice
      if (!target || target.mode !== 'egg_vision' || target.postedToEggLedger || target.postedEggBatchId) {
        return state;
      }
      if (state.eggs.some((batch) => batch.id === action.batch.id)) {
        return state;
      }
      return {
        ...state,
        eggs: [action.batch, ...state.eggs],
        extension: {
          ...state.extension,
          visionSessions: existing.map((session) =>
            session.id === action.sessionId
              ? {
                  ...session,
                  postedToEggLedger: true,
                  postedEggBatchId: action.batch.id,
                }
              : session,
          ),
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'upsert-herbal-profile': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      const exists = herbal.profiles.some((p) => p.userId === action.profile.userId);
      const profiles = exists
        ? herbal.profiles.map((p) => (p.userId === action.profile.userId ? action.profile : p))
        : [action.profile, ...herbal.profiles];
      return {
        ...state,
        extension: { ...state.extension, herbalNetwork: { ...herbal, profiles } },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'add-herbal-record': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: { ...herbal, records: [action.record, ...herbal.records] },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'update-herbal-status': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: {
            ...herbal,
            records: herbal.records.map((r) =>
              r.id === action.recordId
                ? {
                    ...r,
                    reviewStatus: action.reviewStatus,
                    reviewNotes: action.reviewNotes ?? r.reviewNotes,
                    updatedAt: new Date().toISOString().slice(0, 10),
                  }
                : r,
            ),
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'add-herbal-research': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: {
            ...herbal,
            researchProjects: [action.project, ...herbal.researchProjects],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'ask-herbal-question': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: {
            ...herbal,
            farmerQuestions: [action.question, ...herbal.farmerQuestions],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'answer-herbal-question': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: {
            ...herbal,
            farmerQuestions: herbal.farmerQuestions.map((q) =>
              q.id === action.questionId
                ? {
                    ...q,
                    response: action.response,
                    respondedBy: action.respondedBy,
                    respondedAt: action.respondedAt,
                  }
                : q,
            ),
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'add-herbal-product': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: {
            ...herbal,
            products: [action.product, ...herbal.products],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'approve-herbal-product': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: {
            ...herbal,
            products: herbal.products.map((p) =>
              p.id === action.productId
                ? {
                    ...p,
                    approvedForListing: action.approved,
                    regulatoryStatus: action.regulatoryStatus,
                  }
                : p,
            ),
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'inquire-herbal-product': {
      const herbal = state.extension.herbalNetwork ?? structuredClone(SEED_HERBAL_NETWORK);
      return {
        ...state,
        extension: {
          ...state.extension,
          herbalNetwork: {
            ...herbal,
            products: herbal.products.map((p) =>
              p.id === action.productId ? { ...p, inquiries: p.inquiries + 1 } : p,
            ),
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'register-organization': {
      const connect = state.extension.connect ?? structuredClone(SEED_CONNECT_STATE);
      return {
        ...state,
        extension: {
          ...state.extension,
          connect: {
            ...connect,
            organizations: [action.organization, ...connect.organizations],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'update-organization-status': {
      const connect = state.extension.connect ?? structuredClone(SEED_CONNECT_STATE);
      return {
        ...state,
        extension: {
          ...state.extension,
          connect: {
            ...connect,
            organizations: connect.organizations.map((org) =>
              org.id === action.organizationId
                ? {
                    ...org,
                    verificationStatus: action.verificationStatus,
                    integrationStatus: action.integrationStatus,
                  }
                : org,
            ),
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'submit-access-request': {
      const connect = state.extension.connect ?? structuredClone(SEED_CONNECT_STATE);
      return {
        ...state,
        extension: {
          ...state.extension,
          connect: {
            ...connect,
            accessRequests: [action.request, ...connect.accessRequests],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'decide-access-request': {
      const connect = state.extension.connect ?? structuredClone(SEED_CONNECT_STATE);
      return {
        ...state,
        disclosures: action.disclosure ? [action.disclosure, ...state.disclosures] : state.disclosures,
        extension: {
          ...state.extension,
          connect: {
            ...connect,
            accessRequests: connect.accessRequests.map((req) =>
              req.id === action.requestId
                ? {
                    ...req,
                    status: action.decision,
                    decidedBy: action.decidedBy,
                    decidedAt: action.decidedAt,
                  }
                : req,
            ),
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'register-developer-app': {
      const connect = state.extension.connect ?? structuredClone(SEED_CONNECT_STATE);
      return {
        ...state,
        extension: {
          ...state.extension,
          connect: {
            ...connect,
            developerApps: [action.app, ...connect.developerApps],
            developerLogs: [action.log, ...connect.developerLogs],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'update-developer-app-status': {
      const connect = state.extension.connect ?? structuredClone(SEED_CONNECT_STATE);
      return {
        ...state,
        extension: {
          ...state.extension,
          connect: {
            ...connect,
            developerApps: connect.developerApps.map((app) =>
              app.id === action.appId
                ? {
                    ...app,
                    status: action.status,
                    approvedScopes: action.approvedScopes ?? app.approvedScopes,
                  }
                : app,
            ),
            developerLogs: [action.log, ...connect.developerLogs],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'mint-collateral-certificate': {
      const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
      return {
        ...state,
        extension: {
          ...state.extension,
          agriCredit: {
            ...credit,
            certificates: [action.certificate, ...credit.certificates],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'submit-agri-credit-application': {
      const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
      return {
        ...state,
        extension: {
          ...state.extension,
          agriCredit: {
            ...credit,
            applications: [action.application, ...credit.applications],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'decide-agri-credit-application': {
      const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
      return {
        ...state,
        extension: {
          ...state.extension,
          agriCredit: {
            ...credit,
            applications: credit.applications.map((app) =>
              app.id === action.applicationId
                ? {
                    ...app,
                    status: action.decision,
                    decidedBy: action.decidedBy,
                    decidedAt: action.decidedAt,
                    interestRatePercent: action.interestRatePercent ?? app.interestRatePercent,
                    nextMonitoringDate: action.nextMonitoringDate ?? app.nextMonitoringDate,
                    repaymentDueDate: action.repaymentDueDate ?? app.repaymentDueDate,
                    lenderConditions: action.lenderConditions ?? app.lenderConditions,
                  }
                : app,
            ),
            vouchers: action.voucher ? [action.voucher, ...credit.vouchers] : credit.vouchers,
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'redeem-agri-voucher': {
      const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
      const targetVoucher = credit.vouchers.find((v) => v.id === action.voucherId);
      if (!targetVoucher || targetVoucher.remainingAmountUgx < action.redemption.amountUgx || action.redemption.amountUgx <= 0) {
        return state;
      }
      const nextRemaining = targetVoucher.remainingAmountUgx - action.redemption.amountUgx;
      return {
        ...state,
        extension: {
          ...state.extension,
          agriCredit: {
            ...credit,
            vouchers: credit.vouchers.map((v) =>
              v.id === action.voucherId
                ? {
                    ...v,
                    remainingAmountUgx: nextRemaining,
                    status: nextRemaining === 0 ? 'Redeemed' : 'Active',
                  }
                : v,
            ),
            redemptions: [action.redemption, ...credit.redemptions],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'repay-agri-credit': {
      const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
      if (action.repayment.amountUgx <= 0) return state;
      return {
        ...state,
        extension: {
          ...state.extension,
          agriCredit: {
            ...credit,
            repayments: [action.repayment, ...(credit.repayments ?? [])],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'update-valuation-rules': {
      const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
      return {
        ...state,
        extension: {
          ...state.extension,
          agriCredit: {
            ...credit,
            valuationRules: action.rules,
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'generate-asset-monitoring-report': {
      const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
      return {
        ...state,
        extension: {
          ...state.extension,
          agriCredit: {
            ...credit,
            monitoringReports: [action.report, ...(credit.monitoringReports ?? [])],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'add-market-listing': {
      const mkt = state.extension.marketplace ?? structuredClone(SEED_MARKETPLACE_STATE);
      return {
        ...state,
        extension: {
          ...state.extension,
          marketplace: {
            ...mkt,
            listings: [action.listing, ...mkt.listings],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'place-market-order': {
      const mkt = state.extension.marketplace ?? structuredClone(SEED_MARKETPLACE_STATE);
      let nextAgriCredit = state.extension.agriCredit;
      if (action.voucherRedemption && action.order.voucherId) {
        const credit = state.extension.agriCredit ?? structuredClone(SEED_AGRI_CREDIT);
        const targetVoucher = credit.vouchers.find((v) => v.id === action.order.voucherId);
        if (
          !targetVoucher ||
          targetVoucher.remainingAmountUgx < action.voucherRedemption.amountUgx ||
          action.voucherRedemption.amountUgx <= 0
        ) {
          return state;
        }
        nextAgriCredit = {
          ...credit,
          vouchers: credit.vouchers.map((v) => {
            if (v.id !== action.order.voucherId) return v;
            const nextRemaining = v.remainingAmountUgx - action.voucherRedemption!.amountUgx;
            return {
              ...v,
              remainingAmountUgx: nextRemaining,
              status: nextRemaining === 0 ? 'Redeemed' : 'Active',
            };
          }),
          redemptions: [action.voucherRedemption, ...credit.redemptions],
        };
      }
      return {
        ...state,
        extension: {
          ...state.extension,
          ...(nextAgriCredit ? { agriCredit: nextAgriCredit } : {}),
          marketplace: {
            listings: mkt.listings.map((item) =>
              item.id === action.order.listingId
                ? {
                    ...item,
                    quantityAvailable: Math.max(0, item.quantityAvailable - action.order.quantity),
                  }
                : item,
            ),
            orders: [action.order, ...mkt.orders],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'update-market-order-status': {
      const mkt = state.extension.marketplace ?? structuredClone(SEED_MARKETPLACE_STATE);
      return {
        ...state,
        extension: {
          ...state.extension,
          marketplace: {
            ...mkt,
            orders: mkt.orders.map((ord) =>
              ord.id === action.orderId
                ? {
                    ...ord,
                    status: action.status,
                    logisticsPartner: action.logisticsPartner ?? ord.logisticsPartner,
                    updatedAt: action.updatedAt,
                  }
                : ord,
            ),
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'report-disease-case': {
      const existing = state.extension.diseaseReports ?? structuredClone(SEED_DISEASE_REPORTS);
      return {
        ...state,
        extension: {
          ...state.extension,
          diseaseReports: [action.report, ...existing],
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'verify-disease-case': {
      const existing = state.extension.diseaseReports ?? structuredClone(SEED_DISEASE_REPORTS);
      return {
        ...state,
        extension: {
          ...state.extension,
          diseaseReports: existing.map((r) =>
            r.id === action.reportId
              ? {
                  ...r,
                  verificationStatus: action.status,
                  verifiedByVet: action.verifiedByVet,
                  verifiedAt: action.verifiedAt,
                }
              : r,
          ),
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'grant-disclosure':
      return { ...state, disclosures: [action.disclosure, ...state.disclosures], audit: [action.audit, ...state.audit] };
    case 'revoke-disclosure':
      return {
        ...state,
        disclosures: state.disclosures.map((item) => item.id === action.disclosureId ? { ...item, status: 'Revoked' } : item),
        audit: [action.audit, ...state.audit],
      };
    case 'add-audit':
      return { ...state, audit: [action.audit, ...state.audit] };
    case 'complete-task':
      return {
        ...state,
        tasks: state.tasks.map((task) => task.id === action.taskId ? { ...task, completed: true } : task),
        taskCount: Math.max(0, state.taskCount - 1),
        audit: [action.audit, ...state.audit],
      };
    case 'enqueue':
      return { ...state, syncQueue: [action.item, ...state.syncQueue] };
    case 'resolve-conflict':
      return {
        ...state,
        syncQueue: state.syncQueue.map((item) => item.id !== action.itemId ? item : {
          ...item,
          detail: action.choice === 'merge'
            ? `${item.detail} · merged during local review`
            : action.choice === 'keep-existing'
              ? `${item.detail} · existing lot retained`
              : `${item.detail} · local entry retained`,
          conflict: null,
          resolution: action.choice,
          status: action.choice === 'keep-existing' ? 'Dismissed' : 'Queued',
        }),
        audit: [action.audit, ...state.audit],
      };
    case 'sync-queue':
      return {
        ...state,
        syncQueue: state.syncQueue.map((item) => item.status === 'Queued' && !item.conflict
          ? { ...item, status: 'Synced' }
          : item),
        audit: [action.audit, ...state.audit],
      };
    case 'set-offline':
      return { ...state, settings: { ...state.settings, offlineMode: action.offline } };
    case 'partner-request':
      return {
        ...state,
        partnerRequests: [action.request, ...state.partnerRequests],
        syncQueue: action.queueItem ? [action.queueItem, ...state.syncQueue] : state.syncQueue,
      };
    case 'update-settings':
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'update-extension':
      return {
        ...state,
        extension: action.extension,
        ...(action.audit ? { audit: [action.audit, ...state.audit] } : {}),
      };
    case 'set-active-farm':
      return {
        ...state,
        settings: { ...state.settings, farmName: action.farmName },
        extension: { ...state.extension, activeFarmId: action.farmId },
      };
    case 'register-farm': {
      const existing = state.extension.registeredFarms ?? [];
      return {
        ...state,
        settings: { ...state.settings, farmName: action.farm.name },
        extension: {
          ...state.extension,
          activeFarmId: action.farm.id,
          registeredFarms: [action.farm, ...existing],
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'add-farm-record': {
      const existing = state.extension.dailyFarmRecords ?? [];
      return {
        ...state,
        flocks: state.flocks.map((f) =>
          f.id === action.record.flockId && action.record.mortalityCount > 0
            ? {
                ...f,
                birds: Math.max(0, f.birds - action.record.mortalityCount),
                mortality: (f.mortality ?? 0) + action.record.mortalityCount,
              }
            : f,
        ),
        extension: {
          ...state.extension,
          dailyFarmRecords: [action.record, ...existing],
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'update-house-monitoring':
      return {
        ...state,
        extension: {
          ...state.extension,
          houses: state.extension.houses.map((h) =>
            h.id === action.houseId
              ? {
                  ...h,
                  temperature: action.temperature,
                  humidity: action.humidity,
                  waterLevelPercent: action.waterLevelPercent,
                  maintenanceStatus: action.temperature >= 31 || action.humidity >= 75 || action.waterLevelPercent <= 25 ? 'Needs attention' : h.maintenanceStatus,
                }
              : h,
          ),
        },
        audit: [action.audit, ...state.audit],
      };
    case 'assign-farm-staff': {
      const exists = state.extension.users.some((u) => u.id === action.staff.id);
      return {
        ...state,
        extension: {
          ...state.extension,
          users: exists
            ? state.extension.users.map((u) => (u.id === action.staff.id ? action.staff : u))
            : [action.staff, ...state.extension.users],
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'complete-flock-cycle': {
      const existingHistory = state.extension.flockHistory ?? [];
      return {
        ...state,
        flocks: state.flocks.filter((f) => f.id !== action.flockId),
        extension: {
          ...state.extension,
          flockHistory: [action.history, ...existingHistory],
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'add-manure-log': {
      const circular = state.extension.circularEconomy ?? SEED_CIRCULAR_ECONOMY;
      return {
        ...state,
        extension: {
          ...state.extension,
          circularEconomy: {
            ...circular,
            manureLogs: [action.log, ...circular.manureLogs],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'publish-fertilizer-listing': {
      const circular = state.extension.circularEconomy ?? SEED_CIRCULAR_ECONOMY;
      return {
        ...state,
        extension: {
          ...state.extension,
          circularEconomy: {
            ...circular,
            fertilizerListings: [action.listing, ...circular.fertilizerListings],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'record-biogas-assessment': {
      const circular = state.extension.circularEconomy ?? SEED_CIRCULAR_ECONOMY;
      return {
        ...state,
        extension: {
          ...state.extension,
          circularEconomy: {
            ...circular,
            biogasAssessments: [action.assessment, ...circular.biogasAssessments],
          },
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'send-community-protection-notice': {
      const existing = state.extension.communityNotifications ?? SEED_COMMUNITY_NOTIFICATIONS;
      return {
        ...state,
        extension: {
          ...state.extension,
          communityNotifications: [action.notice, ...existing],
        },
        audit: [action.audit, ...state.audit],
      };
    }
    case 'hydrate-cloud-state': {
      const incoming = action.snapshot;
      return {
        ...state,
        ...incoming,
        extension: incoming.extension
          ? hydrateExtensionState(incoming.extension, state.extension)
          : state.extension,
        settings: state.settings,
        syncQueue: state.syncQueue,
      };
    }
    case 'reset':
      return action.state;
    default: {
      const exhaustive: never = action;
      return exhaustive;
    }
  }
}
