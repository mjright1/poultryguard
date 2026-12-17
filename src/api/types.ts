export type CountryCode = 'UG' | 'KE' | 'TZ' | 'RW' | 'NG' | 'GH' | 'ET' | 'ZM';
export type Language =
  | 'en'
  | 'lg'
  | 'nyn'
  | 'ttj'
  | 'ach'
  | 'xog'
  | 'sw'
  | 'ki'
  | 'rw'
  | 'fr'
  | 'ha'
  | 'yo'
  | 'ig'
  | 'tw'
  | 'am'
  | 'om'
  | 'ny';
export type ThemePreference = 'light' | 'dark' | 'system';
export type EggStatus = 'Reconciled' | 'Needs review';
export type QueueStatus = 'Queued' | 'Synced' | 'Dismissed';

export interface Flock {
  id: string;
  farmId?: string;
  breed: string;
  birds: number;
  house: string;
  targetPercent: number;
  health: 'Healthy' | 'Review';
  ageWeeks?: number;
  stockingDate?: string;
  productionType?: 'Layer' | 'Broiler' | 'Dual-purpose' | 'Breeder';
  mortality?: number;
  harvested?: number;
}

export interface EggBatch {
  id: string;
  grade: 'Large' | 'Medium' | 'Mixed';
  count: number;
  qualityPercent: number;
  status: EggStatus;
  collectedAt: string;
}

export interface HealthEvent {
  id: string;
  flockId: string;
  type: string;
  note: string;
  recordedAt: string;
}

export interface TraceCapture {
  id: string;
  flockId: string;
  suggestedCount: number;
  confidence: number;
  reviewed: boolean;
}

export interface Disclosure {
  id: string;
  record: string;
  partner: string;
  purpose: string;
  dataCategories?: DataCategory[];
  durationDays?: number;
  expiresAt?: string;
  status: 'Active until revoked' | 'Purpose limited' | 'Evidence only' | 'Revoked';
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  action: string;
  detail: string;
  occurredAt: string;
}

export interface Partner {
  id: string;
  name: string;
  category: string;
  focus: string;
  note: string;
}

export interface SyncItem {
  id: string;
  idempotencyKey?: string;
  record: string;
  detail: string;
  queuedAt: string;
  status: QueueStatus;
  conflict: string | null;
  resolution: 'keep-local' | 'keep-existing' | 'merge' | null;
}

export interface FarmSettings {
  country?: CountryCode;
  language: Language;
  units: 'metric' | 'imperial';
  notifications: boolean;
  offlineMode: boolean;
  profileName: string;
  farmName: string;
  theme: ThemePreference;
}

export interface PartnerRequest {
  id: string;
  partner: string;
  request: string;
  requestedAt: string;
  status: 'Simulated request created';
}

export interface FarmTask {
  id: string;
  title: string;
  detail: string;
  due: string;
  completed: boolean;
}

export interface HousingRecord {
  id: string;
  farmId?: string;
  name: string;
  type: string;
  capacity: number;
  flockId: string;
  temperature: number;
  humidity: number;
  waterLevelPercent?: number;
  maintenanceDue: string;
  maintenanceStatus: 'Scheduled' | 'Needs attention' | 'Completed';
}

export interface RegisteredFarm {
  id: string;
  name: string;
  location: string;
  ownership: 'Owner-operated' | 'Family Partnership' | 'Cooperative Member' | 'Commercial Lease';
  farmType: 'Layer' | 'Broiler' | 'Dual-purpose' | 'Breeding & Hatchery';
  ownerName: string;
  createdAt: string;
}

export interface DailyFarmRecord {
  id: string;
  farmId: string;
  houseId: string;
  houseName: string;
  flockId: string;
  feedUsedKg: number;
  feedType: 'Starter' | 'Grower' | 'Layer' | 'Finisher';
  waterLiters: number;
  mortalityCount: number;
  healthObservation: string;
  recordedBy: string;
  recordedAt: string;
}

export interface FlockCycleHistory {
  id: string;
  farmId: string;
  house: string;
  breed: string;
  productionType: string;
  birdsPlaced: number;
  mortalityCount: number;
  harvestedCount: number;
  avgLayPercent: number;
  eggsTotal: number;
  startedAt: string;
  completedAt: string;
  outcomeNote: string;
}

export interface FarmAlert {
  id: string;
  title: string;
  detail: string;
  severity: 'High' | 'Medium' | 'Low';
  category: 'Health observation' | 'Operations' | 'Environment';
  status: 'Open' | 'Acknowledged' | 'Snoozed' | 'Resolved';
}

export interface GeoCoordinate {
  lat: number;
  lng: number;
}

export type LocationVerificationStatus =
  | 'registered_verified'
  | 'gps_captured'
  | 'planning_unverified';

export interface FarmLocation {
  id: string;
  name: string;
  type: 'Farm' | 'House';
  latitude: number;
  longitude: number;
  radius: number;
  notes: string;
  verificationStatus?: LocationVerificationStatus;
  boundaryPolygon?: GeoCoordinate[];
  farmId?: string;
}

export interface DiseaseSurveillanceZone {
  id: string;
  title: string;
  district: string;
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  severity: 'Watch' | 'Elevated' | 'Critical Biosecurity';
  signalSource: 'Veterinary Registry' | 'Farm Mortality / Flock Health' | 'Community Early Warning';
  reportedAt: string;
  advisory: string;
}

export type DiseaseReportStatus =
  | 'suspected_unverified'
  | 'vet_verified'
  | 'lab_confirmed'
  | 'cleared_false_alarm';

export type DiseaseSymptomCategory =
  | 'respiratory_distress'
  | 'digestive_bloody_droppings'
  | 'neurological_lethargy'
  | 'mortality_spike'
  | 'production_drop';

export interface DiseaseReport {
  id: string;
  title: string;
  scope: 'own_farm' | 'regional_shared';
  locationName: string;
  district: string;
  latitude: number;
  longitude: number;
  symptomCategory: DiseaseSymptomCategory;
  observedSigns: string;
  unusualBehavior: string;
  mortalityReported: number;
  affectedBirds: number;
  signalSources: Array<'Farm Observation' | 'Computer Vision' | 'Coop Sensor' | 'Lab Assay' | 'Veterinary Clinical'>;
  reporterOrg: string;
  consentToShareRegional: boolean;
  verificationStatus: DiseaseReportStatus;
  verifiedByVet?: string;
  verifiedAt?: string;
  warningLevel: 'Low' | 'Watch' | 'Elevated' | 'Critical';
  radiusKm: number;
  reportedAt: string;
}

export interface WeatherReading {
  id: string;
  day: string;
  temperature: number;
  rainfall: number;
  humidity: number;
  wind: number;
}

export interface GeneratedReport {
  id: string;
  title: string;
  type: string;
  period: string;
  generatedAt: string;
  rows: { metric: string; value: string }[];
}

export interface MarketBuyer {
  id: string;
  name: string;
  region: string;
  product: string;
  indicativePrice: number;
  unit: string;
  demand: string;
  inquiries: number;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: string;
  summary: string;
  read: boolean;
  bookmarked: boolean;
}

export interface CooperativeRequest {
  id: string;
  title: string;
  status: 'Submitted' | 'Under local review' | 'Closed';
}

export interface CooperativeState {
  memberId: string;
  membership: string;
  meetings: { id: string; title: string; date: string; attended: boolean }[];
  contributions: number;
  requests: CooperativeRequest[];
}

export type DeviceCapability =
  | 'bird counting'
  | 'egg counting'
  | 'flock observation'
  | 'batch reconciliation'
  | 'temperature'
  | 'humidity'
  | 'air quality'
  | 'weight measurement';

export type DeviceConnection = 'Edge gateway' | 'Wi-Fi' | 'Ethernet' | 'USB / serial';
export type DeviceIntegrationStatus = 'Local simulation' | 'Planned' | 'Connected';

export interface SensorDevice {
  id: string;
  name: string;
  house: string;
  type: string;
  capabilities?: DeviceCapability[];
  connection?: DeviceConnection;
  integrationStatus?: DeviceIntegrationStatus;
  status: 'Online' | 'Needs review' | 'Offline';
  lastReading: string;
  calibratedAt: string;
  maintenance: boolean;
}

export interface FinanceEntry {
  id: string;
  date: string;
  type: 'Income' | 'Expense';
  category: string;
  amount: number;
  note: string;
}

export interface LocalUser {
  id: string;
  name: string;
  role: 'Owner' | 'Farm manager' | 'Worker' | 'Read only';
  status: 'Active' | 'Invited';
}

export type VisionMode = 'flock_vision' | 'egg_vision';
export type VisionProcessingStatus =
  | 'awaiting_model'
  | 'queued'
  | 'processing'
  | 'awaiting_review'
  | 'reviewed'
  | 'failed'
  | 'service_offline';

export interface VisionBoundingBox {
  trackId: string;
  label: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
  uncertain: boolean;
  crossedLine?: boolean;
}

export interface VisionFramePreview {
  frameIndex: number;
  timestampSec: number;
  boxes: VisionBoundingBox[];
}

export interface EggCollectionZone {
  x: number;
  y: number;
  width: number;
  height: number;
  countingLineY: number;
}

export interface VisionSession {
  id: string;
  mode: VisionMode;
  farmId: string;
  farmName: string;
  houseId: string;
  houseName: string;
  flockId?: string;
  createdAt: string;
  videoSource: string;
  sourceType: 'recorded_upload' | 'live_camera_prep';
  modelVersion: string;
  modelAvailable: boolean;
  originalDetectedCount: number | null;
  reviewedCount: number | null;
  uncertainDetections: number;
  reviewer: string | null;
  reviewedAt: string | null;
  processingStatus: VisionProcessingStatus;
  statusMessage: string;
  averageConfidence: number | null;
  collectionZone?: EggCollectionZone;
  sampleFrames?: VisionFramePreview[];
  uniqueTrackedIdsCount?: number;
  duplicatePreventedCount?: number;
  processingMs?: number;
  postedToEggLedger: boolean;
  postedEggBatchId: string | null;
  eggGrade?: EggBatch['grade'];
}

export type HerbalReviewStatus =
  | 'submitted'
  | 'awaiting_review'
  | 'identification_assessed'
  | 'evidence_reviewed'
  | 'safety_review_completed'
  | 'approved_for_educational_publication'
  | 'restricted'
  | 'withdrawn';

export interface HerbalTeamProfile {
  id: string;
  userId: string;
  name: string;
  collective: string;
  region: string;
  specialty: string;
  charterAccepted: boolean;
  registeredAt: string;
}

export interface HerbalKnowledgeRecord {
  id: string;
  commonName: string;
  scientificName: string;
  localNames: Partial<Record<Language, string>>;
  plantDescription: string;
  plantPartsUsed: string[];
  traditionalReportedUses: Partial<Record<Language, string>>;
  availableResearch: Partial<Record<Language, string>>;
  evidenceLimitations: Partial<Record<Language, string>>;
  safetyInformation: Partial<Record<Language, string>>;
  veterinaryGuidance: Partial<Record<Language, string>>;
  references: string[];
  contributorUserId: string;
  contributorName: string;
  assignedToUserId?: string;
  reviewStatus: HerbalReviewStatus;
  reviewNotes?: string;
  keywords: string[];
  updatedAt: string;
  imageUrl?: string;
  availabilityRegion?: string;
  availabilityStatus?: 'Locally available' | 'Seasonal' | 'Research sample';
  scientificValidationLevel?: 'scientifically_validated_support' | 'traditional_requires_research';
}

export interface HerbalResearchProject {
  id: string;
  title: string;
  leadName: string;
  collaborators: string[];
  herbRecordId?: string;
  summary: string;
  evidenceAttachmentRef: string;
  traditionalKnowledgeConsent: boolean;
  confidentialityLevel: 'restricted' | 'consortium' | 'public_summary';
  attributionPreference: string;
  benefitSharingAgreement: string;
  status: 'proposed' | 'active' | 'under_review' | 'approved_publication';
  createdAt: string;
}

export interface HerbalFarmerQuestion {
  id: string;
  farmerName: string;
  question: string;
  herbRecordId?: string;
  askedAt: string;
  response?: string;
  respondedBy?: string;
  respondedAt?: string;
}

export type HerbalProductCategory =
  | 'raw_botanical'
  | 'processed_botanical'
  | 'herbal_poultry_product'
  | 'research_supported_product'
  | 'approved_veterinary_herbal';

export type HerbalRegulatoryStatus =
  | 'Unverified'
  | 'Safety & quality reviewed'
  | 'Approved veterinary herbal';

export interface HerbalProduct {
  id: string;
  name: string;
  category: HerbalProductCategory;
  source: string;
  supplier: string;
  supplierUserId: string;
  batchCode: string;
  processingMethod: string;
  qualityEvidence: string;
  regulatoryStatus: HerbalRegulatoryStatus;
  approvedForListing: boolean;
  quantity: number;
  unit: string;
  unitPrice: number;
  inquiries: number;
}

export interface HerbalNetworkState {
  profiles: HerbalTeamProfile[];
  records: HerbalKnowledgeRecord[];
  researchProjects: HerbalResearchProject[];
  farmerQuestions: HerbalFarmerQuestion[];
  products: HerbalProduct[];
}

export type InstitutionCategory =
  | 'government'
  | 'bank'
  | 'sacco'
  | 'insurer'
  | 'buyer'
  | 'hatchery'
  | 'feed_supplier'
  | 'veterinary_provider'
  | 'research_institution'
  | 'laboratory'
  | 'development_org'
  | 'technology_provider';

export type InstitutionVerificationStatus =
  | 'registered'
  | 'pending'
  | 'verified'
  | 'connected'
  | 'suspended';
export type InstitutionIntegrationStatus = 'Directory only' | 'Simulated integration' | 'Sandbox' | 'Production';

export type PartnerCapabilityTag =
  | 'Read'
  | 'Write'
  | 'Execute'
  | 'Consent-Only'
  | 'Sandbox API'
  | 'Independent Decision';

export interface InstitutionalOrg {
  id: string;
  name: string;
  category: InstitutionCategory;
  serviceDescription: string;
  contactEmail: string;
  contactPhone: string;
  serviceLocations: string[];
  verificationStatus: InstitutionVerificationStatus;
  integrationStatus: InstitutionIntegrationStatus;
  capabilities?: PartnerCapabilityTag[];
  apiConnectorType?: string;
  usageCount?: number;
  errorCount24h?: number;
  independentDecisionNote?: string;
  registeredByUserId?: string;
  createdAt: string;
}

export type DataCategory =
  | 'flock_summary'
  | 'egg_production_ledger'
  | 'house_environment_logs'
  | 'health_and_vaccination'
  | 'vision_session_counts'
  | 'financial_summary';

export interface DataAccessRequest {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationCategory: InstitutionCategory;
  purpose: string;
  dataCategories: DataCategory[];
  requestedDurationDays: number;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  decidedAt?: string;
  decidedBy?: string;
}

export interface DeveloperApp {
  id: string;
  ownerUserId: string;
  ownerName: string;
  appName: string;
  description: string;
  requestedScopes: string[];
  approvedScopes: string[];
  keyPrefix: string;
  status: 'pending' | 'sandbox_active' | 'approved' | 'suspended' | 'revoked';
  createdAt: string;
}

export interface DeveloperLogEntry {
  id: string;
  appId: string;
  appName: string;
  level: 'info' | 'error';
  endpoint: string;
  statusCode: number;
  message: string;
  occurredAt: string;
}

export interface ConnectState {
  organizations: InstitutionalOrg[];
  accessRequests: DataAccessRequest[];
  developerApps: DeveloperApp[];
  developerLogs: DeveloperLogEntry[];
}

export type EmergencyNeedCategory =
  | 'feed_shortage'
  | 'disease_outbreak'
  | 'veterinary_expense'
  | 'vaccination_biosecurity'
  | 'water_equipment_failure'
  | 'other_emergency';

export interface ValuationRules {
  layerBirdUgx: number;
  broilerBirdUgx: number;
  dualPurposeBirdUgx: number;
  eggTrayUgx: number;
  healthAdjustmentFactor: number;
}

export interface BiologicalCollateralCertificate {
  id: string;
  farmName: string;
  farmerName: string;
  totalBirds: number;
  flockCount: number;
  trustScore: number;
  valuationUgx?: number;
  valuationBreakdown?: string;
  sha256Digest: string;
  bcsMode: 'huawei-bcs-anchored' | 'local-sha256-fallback';
  issuedAt: string;
  status: 'Active' | 'Revoked';
}

export interface AgriCreditApplication {
  id: string;
  certificateId: string;
  farmerName: string;
  farmName: string;
  institutionName: string;
  requestedAmountUgx: number;
  purpose: string;
  requestType?: 'input_credit' | 'emergency_financing';
  emergencyCategory?: EmergencyNeedCategory;
  emergencySeverity?: 'Urgent (24-48h)' | 'High Priority' | 'Standard';
  consentGranted?: boolean;
  authorizedScope?: string[];
  monitoringIntervalDays?: number;
  nextMonitoringDate?: string;
  repaymentDueDate?: string;
  interestRatePercent?: number;
  lenderConditions?: string;
  trustScoreAtSubmission: number;
  status: 'Pending independent assessment' | 'Approved' | 'Rejected';
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface AssetMonitoringReport {
  id: string;
  loanApplicationId?: string;
  certificateId: string;
  farmName: string;
  institutionName: string;
  scheduledDate: string;
  generatedAt: string;
  monitoringWindowOpen: boolean;
  evidenceSources: {
    satelliteStructureNote: string;
    satelliteMode: 'Simulated GIS Perimeter Check' | 'Missing';
    cvBirdsDetected: number | null;
    manualBirdsRecorded: number;
    eggsInWindow: number;
    mortalityReported: number;
  };
  varianceFlag: 'Normal' | 'Significant Drop Flagged' | 'Needs Verification (Missing Feed)';
  flagDetail: string;
  dataTruthfulnessNote: string;
  sharedWithInstitution: boolean;
}

export interface AgriCreditVoucher {
  id: string;
  applicationId: string;
  issuerInstitution: string;
  recipientFarmer: string;
  allowedSupplierCategories: Array<'feed_input' | 'day_old_chicks'>;
  totalAmountUgx: number;
  remainingAmountUgx: number;
  status: 'Active' | 'Redeemed' | 'Expired';
  issuedAt: string;
}

export interface VoucherRedemption {
  id: string;
  voucherId: string;
  supplierName: string;
  itemTitle: string;
  amountUgx: number;
  redeemedAt: string;
}

export interface CreditRepayment {
  id: string;
  voucherId: string;
  sourceType: 'Automated Egg Sales Deduction' | 'Poultry Offtake Settlement' | 'Manual Wallet Repayment';
  sourceRef: string;
  amountUgx: number;
  repaidAt: string;
}

export interface AgriCreditState {
  certificates: BiologicalCollateralCertificate[];
  applications: AgriCreditApplication[];
  vouchers: AgriCreditVoucher[];
  redemptions: VoucherRedemption[];
  repayments?: CreditRepayment[];
  valuationRules?: ValuationRules;
  monitoringReports?: AssetMonitoringReport[];
}

export type MarketplaceCategory =
  | 'poultry_products'
  | 'hatchery_chicks'
  | 'feed_inputs'
  | 'herbal_products'
  | 'veterinary_services';

export type MarketplaceOrderStatus =
  | 'Pending confirmation'
  | 'Confirmed by seller'
  | 'Dispatched / In transit'
  | 'Delivered';

export interface MarketplaceListing {
  id: string;
  category: MarketplaceCategory;
  sellerRole:
    | 'farmer'
    | 'hatchery_operator'
    | 'feed_input_supplier'
    | 'herbal_team_member'
    | 'veterinary_professional';
  sellerName: string;
  farmOrOrgId?: string;
  region: string;
  title: string;
  breedOrSpec: string;
  quantityAvailable: number;
  unit: string;
  unitPriceUgx: number;
  images: string[];
  description: string;
  traceability: {
    originLocation: string;
    batchOrFlockRef: string;
    productionDate: string;
    inspectionNote: string;
    verifiedOrigin: boolean;
  };
  supportsAgriCreditVoucher?: boolean;
  voucherCategory?: 'feed_input' | 'day_old_chicks';
  createdAt: string;
}

export interface MarketplaceOrder {
  id: string;
  listingId: string;
  listingTitle: string;
  category: MarketplaceCategory;
  sellerName: string;
  buyerName: string;
  quantity: number;
  unit: string;
  totalAmountUgx: number;
  paymentMethod: 'Cash / Mobile Money (Simulated)' | 'Closed-Loop Agri-Credit Voucher';
  voucherId?: string;
  logisticsPartner: string;
  deliveryDestination: string;
  status: MarketplaceOrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceState {
  listings: MarketplaceListing[];
  orders: MarketplaceOrder[];
}

export interface ManureBatchLog {
  id: string;
  farmId: string;
  farmName: string;
  houseName: string;
  flockCountSnapshot: number;
  collectedKg: number;
  moistureCategory: 'Fresh litter' | 'Solar-cured compost' | 'Bio-slurry';
  destination: 'Biogas digester' | 'On-farm crop garden' | 'Fertilizer marketplace lot';
  recordedAt: string;
  notes: string;
}

export interface FertilizerListing {
  id: string;
  title: string;
  supplierFarm: string;
  region: string;
  bagWeightKg: number;
  bagsAvailable: number;
  pricePerBagUgx: number;
  npkEstimateNote: string;
  status: 'Available' | 'Reserved' | 'Sold';
  createdAt: string;
}

export interface BiogasAssessmentRecord {
  id: string;
  farmName: string;
  dailyManureKg: number;
  estimatedMethaneM3Day: number;
  recommendedDigesterM3: number;
  dailyBrooderHeatingHours: number;
  estimatedCharcoalSavedKgMonth: number;
  assessedAt: string;
  methodologyNote: string;
}

export interface CircularRecoveryPartner {
  id: string;
  name: string;
  category: 'Organic Fertilizer Aggregator' | 'Biogas EPC & Installer' | 'Horticulture Crop Buyer';
  region: string;
  services: string;
  contactNote: string;
  verificationMode: 'Starter Pilot Partner (Simulated)' | 'Verified Local Partner';
}

export interface CircularEconomyState {
  manureLogs: ManureBatchLog[];
  fertilizerListings: FertilizerListing[];
  biogasAssessments: BiogasAssessmentRecord[];
  recoveryPartners: CircularRecoveryPartner[];
}

export interface CommunityProtectionNotice {
  id: string;
  title: string;
  originDistrict: string;
  radiusKm: number;
  notifiedFarmsCount: number;
  nearbyFarmsPreview: string[];
  severity: 'Watch' | 'Elevated' | 'High';
  verificationStatus: 'Suspected Risk (Unverified)' | 'Vet Verified';
  biosecurityAction: string;
  createdAt: string;
}

export interface FarmExtensionState {
  houses: HousingRecord[];
  alerts: FarmAlert[];
  locations: FarmLocation[];
  weather: WeatherReading[];
  weatherReviews: number;
  reports: GeneratedReport[];
  buyers: MarketBuyer[];
  articles: KnowledgeArticle[];
  cooperative: CooperativeState;
  sensors: SensorDevice[];
  finance: FinanceEntry[];
  users: LocalUser[];
  visionSessions?: VisionSession[];
  herbalNetwork?: HerbalNetworkState;
  connect?: ConnectState;
  agriCredit?: AgriCreditState;
  marketplace?: MarketplaceState;
  surveillanceZones?: DiseaseSurveillanceZone[];
  diseaseReports?: DiseaseReport[];
  circularEconomy?: CircularEconomyState;
  communityNotifications?: CommunityProtectionNotice[];
  activeFarmId?: string;
  registeredFarms?: RegisteredFarm[];
  dailyFarmRecords?: DailyFarmRecord[];
  flockHistory?: FlockCycleHistory[];
}

export interface FarmState {
  flocks: Flock[];
  eggs: EggBatch[];
  healthEvents: HealthEvent[];
  captures: TraceCapture[];
  disclosures: Disclosure[];
  audit: AuditEvent[];
  partners: Partner[];
  syncQueue: SyncItem[];
  partnerRequests: PartnerRequest[];
  tasks: FarmTask[];
  settings: FarmSettings;
  taskCount: number;
  extension: FarmExtensionState;
}

export interface ApiClient {
  createInitialState(): FarmState;
  loadState(): FarmState;
  saveState(state: FarmState): void;
  resetState(): FarmState;
}
