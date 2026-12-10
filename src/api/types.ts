export type Language = 'en' | 'lg' | 'rn';
export type ThemePreference = 'light' | 'dark' | 'system';
export type EggStatus = 'Reconciled' | 'Needs review';
export type QueueStatus = 'Queued' | 'Synced' | 'Dismissed';

export interface Flock {
  id: string;
  breed: string;
  birds: number;
  house: string;
  targetPercent: number;
  health: 'Healthy' | 'Review';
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
  record: string;
  detail: string;
  queuedAt: string;
  status: QueueStatus;
  conflict: string | null;
  resolution: 'keep-local' | 'keep-existing' | 'merge' | null;
}

export interface FarmSettings {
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
  name: string;
  type: string;
  capacity: number;
  flockId: string;
  temperature: number;
  humidity: number;
  maintenanceDue: string;
  maintenanceStatus: 'Scheduled' | 'Needs attention' | 'Completed';
}

export interface FarmAlert {
  id: string;
  title: string;
  detail: string;
  severity: 'High' | 'Medium' | 'Low';
  category: 'Health observation' | 'Operations' | 'Environment';
  status: 'Open' | 'Acknowledged' | 'Snoozed' | 'Resolved';
}

export interface FarmLocation {
  id: string;
  name: string;
  type: 'Farm' | 'House';
  latitude: number;
  longitude: number;
  radius: number;
  notes: string;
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
