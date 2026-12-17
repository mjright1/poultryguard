import type { ApiClient, FarmExtensionState, FarmState } from './types';
import { SEED_HERBAL_NETWORK } from '../herbal/herbalSeed';
import { SEED_CONNECT_STATE } from '../connect/connectSeed';
import { SEED_AGRI_CREDIT } from '../finance/agriCredit';
import { SEED_DISEASE_REPORTS } from '../disease/diseaseSeed';
import { SEED_CIRCULAR_ECONOMY, SEED_COMMUNITY_NOTIFICATIONS } from '../circular/circularSeed';
import { isSupportedLanguage } from '../i18n/translations';

const STORAGE_KEY = 'poultryguard-state';

export const seedState: FarmState = {
  flocks: [
    { id: 'FLOCK-A1', farmId: 'farm-kawempe-1', breed: 'Kuroiler', birds: 420, house: 'House 1', targetPercent: 92, health: 'Healthy', ageWeeks: 26, stockingDate: '2026-06-14', productionType: 'Dual-purpose', mortality: 8, harvested: 12 },
    { id: 'FLOCK-B2', farmId: 'farm-kawempe-1', breed: 'Improved local', birds: 280, house: 'House 2', targetPercent: 88, health: 'Healthy', ageWeeks: 22, stockingDate: '2026-07-10', productionType: 'Layer', mortality: 5, harvested: 0 },
    { id: 'FLOCK-C3', farmId: 'farm-kawempe-1', breed: 'ISA Brown', birds: 360, house: 'House 3', targetPercent: 95, health: 'Healthy', ageWeeks: 30, stockingDate: '2026-05-18', productionType: 'Layer', mortality: 4, harvested: 0 },
  ],
  eggs: [
    { id: 'EG-2026-1209-A', grade: 'Large', count: 76, qualityPercent: 96, status: 'Reconciled', collectedAt: 'Today · 09:42' },
    { id: 'EG-2026-1209-B', grade: 'Medium', count: 108, qualityPercent: 91, status: 'Needs review', collectedAt: 'Today · 08:16' },
    { id: 'EG-2026-1208-C', grade: 'Mixed', count: 132, qualityPercent: 88, status: 'Reconciled', collectedAt: 'Yesterday · 16:55' },
  ],
  healthEvents: [
    { id: 'health-1', flockId: 'FLOCK-A1', type: 'Routine observation', note: 'Birds active; water line checked.', recordedAt: 'Today · 08:20' },
    { id: 'health-2', flockId: 'FLOCK-B2', type: 'Housing check', note: 'Inspect House 2 ventilation during next round.', recordedAt: 'Today · 07:55' },
  ],
  captures: [
    { id: 'capture-1', flockId: 'FLOCK-B2', suggestedCount: 280, confidence: 88, reviewed: false },
  ],
  disclosures: [
    { id: 'disclosure-1', record: 'FLOCK-A1 batch', partner: 'Nile Fresh Buyers', purpose: 'Buyer quality verification', status: 'Active until revoked', createdAt: 'Today · 09:14' },
    { id: 'disclosure-2', record: 'House 1 environment log', partner: 'Kampala Vet Services', purpose: 'Veterinary consultation', status: 'Purpose limited', createdAt: 'Today · 08:52' },
    { id: 'disclosure-3', record: 'EG-2026-1209-A', partner: 'Kasaana Poultry Co-op', purpose: 'Coop certification evidence', status: 'Evidence only', createdAt: 'Yesterday · 16:40' },
  ],
  audit: [
    { id: 'audit-1', action: 'Consent granted', detail: 'Nile Fresh Buyers · FLOCK-A1 · Buyer quality verification', occurredAt: 'Today · 09:14' },
    { id: 'audit-2', action: 'Purpose restricted', detail: 'Kampala Vet Services · House 1 · Consultation only', occurredAt: 'Today · 08:52' },
    { id: 'audit-3', action: 'Evidence shared', detail: 'Kasaana Poultry Co-op · EG-2026-1209-A · Evidence only', occurredAt: 'Yesterday · 16:40' },
  ],
  partners: [
    { id: 'nile', name: 'Nile Fresh Buyers', category: 'Buyer', focus: 'Batch traceability review', note: 'Selected egg-batch quality records' },
    { id: 'kampala-vet', name: 'Kampala Vet Services', category: 'Vet', focus: 'Flock health consultation', note: 'Consultation only; share selected records' },
    { id: 'green-acre', name: 'Green Acre SACCO', category: 'SACCO', focus: 'Producer finance inquiry', note: 'Credit decisions are independent' },
    { id: 'agrifeed', name: 'AgriFeed Uganda', category: 'Supplier', focus: 'Feed and delivery request', note: 'Product and delivery information' },
    { id: 'farmsure', name: 'FarmSure Partners', category: 'Insurer', focus: 'Risk preparedness information', note: 'Coverage decisions are independent' },
    { id: 'maaif', name: 'MAAIF District Desk', category: 'Government', focus: 'Producer record sharing', note: 'Explicit consent required before sharing' },
  ],
  tasks: [
    { id: 'task-1', title: 'Inspect House 2', detail: 'Check water lines · FLOCK-B2', due: '10:30 AM · Today', completed: false },
    { id: 'task-2', title: 'Record feed delivery', detail: 'Update House 1 inventory', due: 'Today', completed: false },
    { id: 'task-3', title: 'Review egg batch', detail: 'Reconcile EG-2026-1209-B', due: 'Tomorrow', completed: false },
    { id: 'task-4', title: 'Check House 3 bedding', detail: 'Routine housing check · FLOCK-C3', due: 'Tomorrow', completed: false },
  ],
  syncQueue: [
    { id: 'sync-1', record: 'EG-2026-1209-B', detail: 'Egg ledger · House 1', queuedAt: '09:42', status: 'Queued', conflict: 'Duplicate lot conflict', resolution: null },
    { id: 'sync-2', record: 'FLOCK-A1 temperature', detail: 'Environment log · House 1', queuedAt: '09:38', status: 'Synced', conflict: null, resolution: null },
    { id: 'sync-3', record: 'Task: inspect House 2', detail: 'Farm task · FLOCK-B2', queuedAt: '09:31', status: 'Queued', conflict: null, resolution: null },
  ],
  partnerRequests: [],
  settings: {
    country: 'UG',
    language: 'en',
    units: 'metric',
    notifications: true,
    offlineMode: false,
    profileName: 'Samuel Wasswa',
    farmName: 'Kawempe Farm',
    theme: 'light',
  },
  taskCount: 4,
  extension: {
    houses: [
      { id: 'house-1', farmId: 'farm-kawempe-1', name: 'House 1', type: 'Deep litter', capacity: 500, flockId: 'FLOCK-A1', temperature: 26, humidity: 62, waterLevelPercent: 84, maintenanceDue: 'Dec 12', maintenanceStatus: 'Scheduled' },
      { id: 'house-2', farmId: 'farm-kawempe-1', name: 'House 2', type: 'Deep litter', capacity: 350, flockId: 'FLOCK-B2', temperature: 29, humidity: 71, waterLevelPercent: 62, maintenanceDue: 'Today', maintenanceStatus: 'Needs attention' },
      { id: 'house-3', farmId: 'farm-kawempe-1', name: 'House 3', type: 'Cage-free layer', capacity: 450, flockId: 'FLOCK-C3', temperature: 25, humidity: 58, waterLevelPercent: 91, maintenanceDue: 'Dec 18', maintenanceStatus: 'Scheduled' },
    ],
    alerts: [
      { id: 'alert-1', title: 'Review House 2 ventilation', detail: 'Warm, humid reading recorded. Verify with a manual check; this is not a diagnosis.', severity: 'High', category: 'Environment', status: 'Open' },
      { id: 'alert-2', title: 'FLOCK-B2 observation follow-up', detail: 'Routine observation is due for human review. Non-diagnostic prompt only.', severity: 'Medium', category: 'Health observation', status: 'Open' },
      { id: 'alert-3', title: 'Egg batch requires reconciliation', detail: 'EG-2026-1209-B has not been reconciled.', severity: 'Low', category: 'Operations', status: 'Acknowledged' },
    ],
    locations: [
      { id: 'location-farm', name: 'Kawempe Farm', type: 'Farm', latitude: 0.3691, longitude: 32.5668, radius: 250, notes: 'Synthetic reference point near Kampala; not a device location.' },
      { id: 'location-house-1', name: 'House 1', type: 'House', latitude: 0.3698, longitude: 32.5672, radius: 35, notes: 'Approximate diagram pin for planning.' },
      { id: 'location-house-2', name: 'House 2', type: 'House', latitude: 0.3686, longitude: 32.5662, radius: 35, notes: 'Approximate diagram pin for planning.' },
    ],
    weather: [
      { id: 'weather-today', day: 'Today', temperature: 27, rainfall: 2, humidity: 68, wind: 11 },
      { id: 'weather-tomorrow', day: 'Tomorrow', temperature: 28, rainfall: 5, humidity: 72, wind: 9 },
      { id: 'weather-next', day: 'Day 3', temperature: 26, rainfall: 0, humidity: 61, wind: 13 },
    ],
    weatherReviews: 0,
    reports: [],
    buyers: [
      { id: 'buyer-nile', name: 'Nile Fresh Buyers', region: 'Kampala', product: 'Table eggs', indicativePrice: 12500, unit: 'tray of 30', demand: 'Seeking weekly supply', inquiries: 0 },
      { id: 'buyer-green', name: 'Green Basket Co-op', region: 'Wakiso', product: 'Broiler birds', indicativePrice: 18000, unit: 'bird', demand: 'Smallholder lots considered', inquiries: 0 },
      { id: 'buyer-market', name: 'Kampala Produce Exchange', region: 'Kampala', product: 'Table eggs', indicativePrice: 11800, unit: 'tray of 30', demand: 'Market-day collection', inquiries: 0 },
    ],
    articles: [
      { id: 'article-water', title: 'Daily water-line checks', category: 'Housing', summary: 'A practical checklist for checking flow, leaks, and access during routine rounds.', read: false, bookmarked: true },
      { id: 'article-biosecurity', title: 'Small-farm biosecurity basics', category: 'Biosecurity', summary: 'Simple entry, cleaning, and visitor practices to review with local extension staff.', read: false, bookmarked: false },
      { id: 'article-eggs', title: 'Clean egg handling and storage', category: 'Production', summary: 'Collection, sorting, and storage practices for maintaining an orderly egg ledger.', read: true, bookmarked: false },
      { id: 'article-records', title: 'Keeping useful flock records', category: 'Records', summary: 'Use dated observations and consistent counts to support farm decisions.', read: false, bookmarked: false },
    ],
    cooperative: {
      memberId: 'KPC-0248',
      membership: 'Active local membership',
      meetings: [
        { id: 'meeting-1', title: 'Monthly producer check-in', date: 'Dec 16 · 10:00', attended: false },
        { id: 'meeting-2', title: 'Feed buying group review', date: 'Dec 02 · 14:00', attended: true },
      ],
      contributions: 85000,
      requests: [],
    },
    sensors: [
      { id: 'sensor-1', name: 'House 1 climate logger', house: 'House 1', type: 'Temperature / humidity', capabilities: ['temperature', 'humidity'], connection: 'Wi-Fi', integrationStatus: 'Local simulation', status: 'Online', lastReading: '26°C · 62% RH', calibratedAt: 'Nov 28', maintenance: false },
      { id: 'sensor-2', name: 'House 2 climate logger', house: 'House 2', type: 'Temperature / humidity', capabilities: ['temperature', 'humidity'], connection: 'Wi-Fi', integrationStatus: 'Local simulation', status: 'Needs review', lastReading: '29°C · 71% RH', calibratedAt: 'Oct 15', maintenance: true },
      { id: 'sensor-3', name: 'Feed store scale', house: 'Feed store', type: 'Weight', capabilities: ['weight measurement'], connection: 'USB / serial', integrationStatus: 'Local simulation', status: 'Offline', lastReading: 'No recent reading', calibratedAt: 'Nov 02', maintenance: false },
      { id: 'camera-house-1', name: 'House 1 flock camera', house: 'House 1', type: 'Computer vision camera', capabilities: ['bird counting', 'flock observation'], connection: 'Edge gateway', integrationStatus: 'Planned', status: 'Offline', lastReading: 'No live connection', calibratedAt: 'Not calibrated', maintenance: false },
      { id: 'counter-house-1', name: 'Egg line counter', house: 'House 1', type: 'Dedicated egg counter', capabilities: ['egg counting', 'batch reconciliation'], connection: 'Edge gateway', integrationStatus: 'Planned', status: 'Offline', lastReading: 'No live connection', calibratedAt: 'Not calibrated', maintenance: false },
    ],
    finance: [
      { id: 'finance-1', date: 'Today', type: 'Income', category: 'Egg sales', amount: 250000, note: 'Local synthetic estimate' },
      { id: 'finance-2', date: 'Yesterday', type: 'Expense', category: 'Feed', amount: 174000, note: 'Feed stock entry' },
      { id: 'finance-3', date: 'Dec 07', type: 'Expense', category: 'Utilities', amount: 42000, note: 'Farm operating cost' },
    ],
    users: [
      { id: 'user-owner', name: 'Samuel Wasswa', role: 'Owner', status: 'Active' },
      { id: 'user-manager', name: 'Grace N. · local profile', role: 'Farm manager', status: 'Active' },
      { id: 'user-worker', name: 'Farm worker · local profile', role: 'Worker', status: 'Active' },
    ],
    visionSessions: [],
    herbalNetwork: SEED_HERBAL_NETWORK,
    connect: SEED_CONNECT_STATE,
    agriCredit: SEED_AGRI_CREDIT,
    circularEconomy: SEED_CIRCULAR_ECONOMY,
    communityNotifications: SEED_COMMUNITY_NOTIFICATIONS,
    activeFarmId: 'farm-kawempe-1',
    registeredFarms: [
      {
        id: 'farm-kawempe-1',
        name: 'Kawempe Farm',
        location: 'Kampala, Central Region',
        ownership: 'Owner-operated',
        farmType: 'Layer',
        ownerName: 'Samuel Wasswa',
        createdAt: '2026-01-12',
      },
      {
        id: 'farm-wakiso-2',
        name: 'Wakiso Hatchery Annex',
        location: 'Wakiso District',
        ownership: 'Cooperative Member',
        farmType: 'Dual-purpose',
        ownerName: 'Samuel Wasswa',
        createdAt: '2026-05-04',
      },
    ],
    dailyFarmRecords: [
      {
        id: 'frec-1',
        farmId: 'farm-kawempe-1',
        houseId: 'house-1',
        houseName: 'House 1',
        flockId: 'FLOCK-A1',
        feedUsedKg: 48,
        feedType: 'Layer',
        waterLiters: 92,
        mortalityCount: 0,
        healthObservation: 'Alert feeding posture; clean drinkers flushed.',
        recordedBy: 'Grace Namukasa',
        recordedAt: 'Today · 07:30',
      },
      {
        id: 'frec-2',
        farmId: 'farm-kawempe-1',
        houseId: 'house-2',
        houseName: 'House 2',
        flockId: 'FLOCK-B2',
        feedUsedKg: 32,
        feedType: 'Grower',
        waterLiters: 64,
        mortalityCount: 1,
        healthObservation: 'Warm noon air; opened side curtains for cross-ventilation.',
        recordedBy: 'Peter Ssemakula',
        recordedAt: 'Yesterday · 17:15',
      },
    ],
    flockHistory: [
      {
        id: 'hist-cycle-2025b',
        farmId: 'farm-kawempe-1',
        house: 'House 1',
        breed: 'Kuroiler Batch 2025-B',
        productionType: 'Dual-purpose',
        birdsPlaced: 400,
        mortalityCount: 14,
        harvestedCount: 386,
        avgLayPercent: 86,
        eggsTotal: 64200,
        startedAt: '2025-02-10',
        completedAt: '2026-04-28',
        outcomeNote: '96.5% cycle survival; off-take completed with Nile Fresh Buyers.',
      },
      {
        id: 'hist-cycle-2025a',
        farmId: 'farm-kawempe-1',
        house: 'House 3',
        breed: 'ISA Brown Layer Cycle 1',
        productionType: 'Layer',
        birdsPlaced: 350,
        mortalityCount: 9,
        harvestedCount: 341,
        avgLayPercent: 91,
        eggsTotal: 91850,
        startedAt: '2024-11-05',
        completedAt: '2026-03-15',
        outcomeNote: 'High lay consistency across 68 weeks; zero Newcastle incidents.',
      },
    ],
  },
};

function createInitialState(): FarmState {
  return structuredClone(seedState);
}

function normalizeLanguage(lang: unknown): FarmState['settings']['language'] {
  if (isSupportedLanguage(lang)) return lang;
  if (lang === 'rn') return 'nyn';
  return 'en';
}

function isFarmState(value: unknown): value is FarmState {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<FarmState>;
  return Array.isArray(candidate.flocks)
    && Array.isArray(candidate.eggs)
    && Array.isArray(candidate.healthEvents)
    && Array.isArray(candidate.captures)
    && Array.isArray(candidate.disclosures)
    && Array.isArray(candidate.audit)
    && Array.isArray(candidate.partners)
    && Array.isArray(candidate.syncQueue)
    && Array.isArray(candidate.partnerRequests)
    && Array.isArray(candidate.tasks)
    && typeof candidate.taskCount === 'number'
    && typeof candidate.extension === 'object'
    && candidate.extension !== null
    && Array.isArray(candidate.extension.houses)
    && Array.isArray(candidate.extension.alerts)
    && Array.isArray(candidate.extension.locations)
    && Array.isArray(candidate.extension.weather)
    && Array.isArray(candidate.extension.reports)
    && Array.isArray(candidate.extension.buyers)
    && Array.isArray(candidate.extension.articles)
    && Array.isArray(candidate.extension.sensors)
    && Array.isArray(candidate.extension.finance)
    && Array.isArray(candidate.extension.users)
    && typeof candidate.settings === 'object'
    && candidate.settings !== null
    && isSupportedLanguage(candidate.settings.language)
    && (candidate.settings.units === 'metric' || candidate.settings.units === 'imperial')
    && typeof candidate.settings.profileName === 'string'
    && typeof candidate.settings.farmName === 'string';
}

function isFarmStateBase(value: unknown): value is Omit<FarmState, 'extension'> & { extension?: FarmExtensionState } {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<FarmState>;
  return Array.isArray(candidate.flocks)
    && Array.isArray(candidate.eggs)
    && Array.isArray(candidate.healthEvents)
    && Array.isArray(candidate.captures)
    && Array.isArray(candidate.disclosures)
    && Array.isArray(candidate.audit)
    && Array.isArray(candidate.partners)
    && Array.isArray(candidate.syncQueue)
    && Array.isArray(candidate.partnerRequests)
    && Array.isArray(candidate.tasks)
    && typeof candidate.taskCount === 'number'
    && typeof candidate.settings === 'object'
    && candidate.settings !== null
    && isSupportedLanguage(candidate.settings.language)
    && (candidate.settings.units === 'metric' || candidate.settings.units === 'imperial')
    && typeof candidate.settings.profileName === 'string'
    && typeof candidate.settings.farmName === 'string';
}

function mergeSeedRecordsById<T extends { id: string }>(
  existing: T[] | undefined,
  seed: T[],
  backfill?: (cur: T, ref: T) => T,
): T[] {
  const list = Array.isArray(existing) ? existing : [];
  const seedById = new Map(seed.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const merged = list.map((item) => {
    seen.add(item.id);
    const ref = seedById.get(item.id);
    return ref && backfill ? backfill(item, ref) : item;
  });
  for (const ref of seed) {
    if (!seen.has(ref.id)) merged.push(structuredClone(ref));
  }
  return merged;
}

export function hydrateExtensionState(ext: FarmExtensionState, fallbackExt: FarmExtensionState): FarmExtensionState {
  const storedHerbal = ext.herbalNetwork;
  const mergedHerbalRecords = mergeSeedRecordsById(
    storedHerbal?.records,
    SEED_HERBAL_NETWORK.records,
    (cur, ref) => ({
      ...cur,
      imageUrl: cur.imageUrl ?? ref.imageUrl,
      availabilityRegion: cur.availabilityRegion ?? ref.availabilityRegion,
      availabilityStatus: cur.availabilityStatus ?? ref.availabilityStatus,
      scientificValidationLevel: cur.scientificValidationLevel ?? ref.scientificValidationLevel,
      traditionalReportedUses: { ...ref.traditionalReportedUses, ...cur.traditionalReportedUses },
      safetyInformation: { ...ref.safetyInformation, ...cur.safetyInformation },
      veterinaryGuidance: { ...ref.veterinaryGuidance, ...cur.veterinaryGuidance },
      localNames: { ...ref.localNames, ...cur.localNames },
    }),
  );

  const storedConnect = ext.connect ?? SEED_CONNECT_STATE;
  const mergedOrganizations = mergeSeedRecordsById(storedConnect.organizations, SEED_CONNECT_STATE.organizations);

  const storedCredit = ext.agriCredit ?? SEED_AGRI_CREDIT;
  const mergedCredit = {
    ...SEED_AGRI_CREDIT,
    ...storedCredit,
    valuationRules: storedCredit.valuationRules ?? SEED_AGRI_CREDIT.valuationRules,
    monitoringReports: storedCredit.monitoringReports ?? [],
  };

  const storedCircular = ext.circularEconomy ?? SEED_CIRCULAR_ECONOMY;

  return {
    ...ext,
    activeFarmId: ext.activeFarmId ?? fallbackExt.activeFarmId,
    registeredFarms: ext.registeredFarms ?? fallbackExt.registeredFarms,
    dailyFarmRecords: ext.dailyFarmRecords ?? fallbackExt.dailyFarmRecords,
    flockHistory: ext.flockHistory ?? fallbackExt.flockHistory,
    herbalNetwork: {
      ...(storedHerbal ?? SEED_HERBAL_NETWORK),
      records: mergedHerbalRecords,
    },
    connect: {
      ...storedConnect,
      organizations: mergedOrganizations,
    },
    diseaseReports: mergeSeedRecordsById(ext.diseaseReports, SEED_DISEASE_REPORTS),
    agriCredit: mergedCredit,
    circularEconomy: {
      manureLogs: mergeSeedRecordsById(storedCircular.manureLogs, SEED_CIRCULAR_ECONOMY.manureLogs),
      fertilizerListings: mergeSeedRecordsById(storedCircular.fertilizerListings, SEED_CIRCULAR_ECONOMY.fertilizerListings),
      biogasAssessments: storedCircular.biogasAssessments ?? [],
      recoveryPartners: mergeSeedRecordsById(storedCircular.recoveryPartners, SEED_CIRCULAR_ECONOMY.recoveryPartners),
    },
    communityNotifications: mergeSeedRecordsById(ext.communityNotifications, SEED_COMMUNITY_NOTIFICATIONS),
    users: ext.users.map((u) => (u.name === 'Joseph Mukasa' ? { ...u, name: 'Samuel Wasswa' } : u)),
  };
}

export const mockClient: ApiClient = {
  createInitialState,
  loadState() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored: unknown = JSON.parse(raw) as unknown;
        if (isFarmState(stored)) {
          const fallbackExt = createInitialState().extension;
          return {
            ...stored,
            settings: {
              ...stored.settings,
              country: stored.settings.country ?? 'UG',
              language: normalizeLanguage(stored.settings.language),
            },
            extension: hydrateExtensionState(stored.extension, fallbackExt),
          };
        }
        if (isFarmStateBase(stored)) {
          return {
            ...stored,
            settings: {
              ...stored.settings,
              country: stored.settings.country ?? 'UG',
              language: normalizeLanguage(stored.settings.language),
            },
            extension: createInitialState().extension,
          };
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    return createInitialState();
  },
  saveState(state) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  },
  resetState() {
    window.localStorage.removeItem(STORAGE_KEY);
    return createInitialState();
  },
};
