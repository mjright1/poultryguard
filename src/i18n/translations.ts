import type { Language } from '../api/types';

export type TranslationKey =
  | 'overview' | 'flocks' | 'eggs' | 'predict' | 'traceability' | 'partners' | 'sync' | 'settings'
  | 'houses' | 'alerts' | 'farmGeo' | 'weather' | 'reports' | 'analytics' | 'market' | 'knowledge'
  | 'cooperative' | 'sensors' | 'finance' | 'admin' | 'monitoring' | 'farmTools' | 'administration'
  | 'workspace' | 'connections' | 'farmOperations' | 'goodMorning' | 'overviewSubtitle'
  | 'todayAtFarm' | 'activeFlocks' | 'todaysEggs' | 'feedRemaining' | 'openTasks'
  | 'addFlock' | 'recordCollection' | 'viewAllFlocks' | 'captureCollection' | 'saveCollection'
  | 'saveChanges' | 'reviewCapture' | 'manageAccess' | 'newDisclosure' | 'managePartners'
  | 'recordHealthEvent' | 'resolveConflict' | 'syncNow' | 'saveSettings' | 'resetDemo'
  | 'localOnly' | 'language' | 'units' | 'notifications' | 'offlineMode' | 'profile'
  | 'overviewDescription' | 'flocksDescription' | 'eggsDescription' | 'predictDescription'
  | 'traceabilityDescription' | 'partnersDescription' | 'syncDescription' | 'settingsDescription'
  | 'appTheme' | 'themeSystem' | 'themeLight' | 'themeDark' | 'metricUnits' | 'imperialUnits'
  | 'farmStatus' | 'allFlocks' | 'allBatches' | 'auditHistory' | 'recentActivity' | 'partnerDirectory'
  | 'healthEvents' | 'inventory' | 'data' | 'loading' | 'empty' | 'error' | 'tryAgain' | 'retry'
  | 'noRecords' | 'createFirstRecord' | 'noResults' | 'systemStatus' | 'simulated';

type TranslationSet = Record<TranslationKey, string>;

const en: TranslationSet = {
  overview: 'Overview', flocks: 'Flocks', eggs: 'Egg ledger', predict: 'Flock predict',
  traceability: 'Traceability', partners: 'Partners', sync: 'Offline sync', settings: 'Settings',
  houses: 'Poultry houses', alerts: 'Alerts', farmGeo: 'Farm geo', weather: 'Weather',
  reports: 'Reports', analytics: 'Analytics', market: 'Poultry market', knowledge: 'Knowledge centre',
  cooperative: 'Cooperative', sensors: 'Sensor management', finance: 'Finance', admin: 'Admin',
  monitoring: 'Monitoring & insight', farmTools: 'Farm services', administration: 'Administration',
  workspace: 'Farm workspace', connections: 'Connections', farmOperations: 'Farm operations',
  goodMorning: 'Good morning', overviewSubtitle: 'A clear view of today’s farm operations.',
  todayAtFarm: 'TODAY AT YOUR FARM · KAMPALA, UGANDA', activeFlocks: 'Active flocks',
  todaysEggs: 'Today’s eggs', feedRemaining: 'Feed remaining', openTasks: 'Open tasks',
  addFlock: 'Add flock', recordCollection: 'Record collection', viewAllFlocks: 'View all flocks',
  captureCollection: 'Capture a collection', saveCollection: 'Save collection', saveChanges: 'Save changes',
  reviewCapture: 'Review capture', manageAccess: 'Manage data access', newDisclosure: 'New disclosure',
  managePartners: 'Manage partners', recordHealthEvent: 'Record health event', resolveConflict: 'Resolve conflict',
  syncNow: 'Sync ready records', saveSettings: 'Save settings', resetDemo: 'Reset workspace',
  localOnly: 'Local-only workspace', language: 'Language', units: 'Units', notifications: 'Notifications',
  offlineMode: 'Offline mode', profile: 'Farm profile', overviewDescription: 'Monitor flocks, collections, feed, and farm priorities.',
  flocksDescription: 'Track your birds, production, health events, and reviewable captures.',
  eggsDescription: 'Capture collections, reconcile lots, and preserve a local audit trail.',
  predictDescription: 'Review planning estimates alongside real farm observations.',
  traceabilityDescription: 'Choose what records are shared, with whom, and for what purpose.',
  partnersDescription: 'Review organizations and prepare purpose-limited connection requests.',
  syncDescription: 'Manage offline activity and resolve record conflicts on this device.',
  settingsDescription: 'Set language, measurement units, notifications, and local preferences.',
  appTheme: 'Appearance', themeSystem: 'Use device setting', themeLight: 'Light', themeDark: 'Dark',
  metricUnits: 'Birds · kg · eggs', imperialUnits: 'Birds · lb · eggs',
  farmStatus: 'Farm status', allFlocks: 'All flocks', allBatches: 'Collection log', auditHistory: 'Audit history',
  recentActivity: 'Recent activity', partnerDirectory: 'Partner directory', healthEvents: 'Health events',
  inventory: 'Flock inventory', data: 'Data', loading: 'Loading', empty: 'Empty', error: 'Error',
  tryAgain: 'Try again', retry: 'Retry', noRecords: 'No records to show', createFirstRecord: 'Create the first record',
  noResults: 'No matching records', systemStatus: 'All systems operational', simulated: 'Local workflow · no external connection',
};

const lg: TranslationSet = {
  ...en,
  overview: 'Eby’awamu', flocks: 'Enteekateeka z’ennyonyi', eggs: 'Ebiwandiiko by’amagi',
  houses: 'Amayumba g’enkoko', alerts: 'Obulabula', farmGeo: 'Ekifo kya faamu', weather: 'Obudde',
  reports: 'Lipoota', analytics: 'Okwekenneenya', market: 'Akatale k’enkoko', knowledge: 'Ekifo ky’okuyiga',
  cooperative: 'Koperative', sensors: 'Ebipima', finance: 'Eby’ensimbi', admin: 'Abaddukanya',
  monitoring: 'Okulondoola n’okutegeera', farmTools: 'Obuweereza bwa faamu', administration: 'Okuddukanya',
  predict: 'Okuteebereza', traceability: 'Okulondoola', partners: 'Abakozi', sync: 'Okutusa ebikwata',
  settings: 'Enteekateeka', workspace: 'Ekifo ky’omulimu', connections: 'Enkolagana',
  farmOperations: 'Emirimu gy’ebyalo', goodMorning: 'Wasuze otya', overviewSubtitle: 'Weetegereze emirimu gy’ebyalo egy’olunaku luno.',
  activeFlocks: 'Enteekateeka ezikola', todaysEggs: 'Amagi ga leero', feedRemaining: 'Emmere esigaddeyo', openTasks: 'Emirimu egikyaliwo',
  addFlock: 'Yongera ekibinja', recordCollection: 'Wandiika okukungula', viewAllFlocks: 'Laba ebibinja byonna',
  captureCollection: 'Wandiika okukungula amagi', saveCollection: 'Tereka okukungula', saveChanges: 'Tereka enkyukakyuka',
  reviewCapture: 'Kebera okubala', manageAccess: 'Fuga okufuna ebikwata', newDisclosure: 'Yongera okukkiriza',
  managePartners: 'Fuga abakozi', recordHealthEvent: 'Wandiika ku bulamu', resolveConflict: 'Gonjoola obutakkaanya',
  syncNow: 'Tusa ebikwata ebitegeerekese', saveSettings: 'Tereka enteekateeka', resetDemo: 'Zzaawo eby’okulabirako',
  localOnly: 'Ekifo kino kya kompyuta eno', language: 'Olulimi', units: 'Ebipimo', notifications: 'Obubaka',
  offlineMode: 'Embeera etali ku yintaneeti', profile: 'Ebikwata ku faamu', settingsDescription: 'Teekateeka olulimi, ebipimo, n’ebirala.',
};

const rn: TranslationSet = {
  ...en,
  overview: 'Okureeba byona', flocks: 'Ebitebe by’enkoko', eggs: 'Eby’okubara amagi',
  houses: 'Enju z’enkoko', alerts: 'Okurabura', farmGeo: 'Ekibanja kya faamu', weather: 'Obwire',
  reports: 'Ripoota', analytics: 'Okwegyesa ebikwatibwaho', market: 'Akatale k’enkoko', knowledge: 'Ekicweka ky’okwega',
  cooperative: 'Koperative', sensors: 'Eby’okupima', finance: 'Eby’esente', admin: 'Abakuru',
  monitoring: 'Okulondoola n’okwetegyereza', farmTools: 'Obuheereza bwa faamu', administration: 'Okutegeka',
  predict: 'Okuteebereza', traceability: 'Okukurata', partners: 'Abanywani', sync: 'Okutuma ebikwatibwaho',
  settings: 'Enteekateeka', workspace: 'Omwanya gw’emirimo', connections: 'Enkoragana',
  farmOperations: 'Emirimo ya faamu', goodMorning: 'Oraire ota', overviewSubtitle: 'Reeba emirimo ya faamu eya hati.',
  activeFlocks: 'Ebitebe ebiriho', todaysEggs: 'Amagi ga hati', feedRemaining: 'Emere esigaire', openTasks: 'Emirimo etakahweire',
  addFlock: 'Ongyeraho ekitebe', recordCollection: 'Handika amagi', viewAllFlocks: 'Reeba ebitebe byona',
  captureCollection: 'Handika okujunira amagi', saveCollection: 'Bika okujunira', saveChanges: 'Bika empinduka',
  reviewCapture: 'Reeba okubara', manageAccess: 'Tegeka okuhika aha makuru', newDisclosure: 'Ongyeraho okuhayo',
  managePartners: 'Tegeka abanywani', recordHealthEvent: 'Handika eby’obuzima', resolveConflict: 'Mara obutaikirizana',
  syncNow: 'Tuma ebikwatibwaho', saveSettings: 'Bika enteekateeka', resetDemo: 'Garura eby’okureeberaho',
  localOnly: 'Omurimo oguri aha kyuma kino', language: 'Orurimi', units: 'Ebipimo', notifications: 'Obuhandiike',
  offlineMode: 'Omutimbagano gutariho', profile: 'Ebikwata aha faamu', settingsDescription: 'Tegeka orurimi, ebipimo n’enteekateeka.',
};

export const translations: Record<Language, TranslationSet> = { en, lg, rn };

export function t(language: Language, key: TranslationKey): string {
  return translations[language][key];
}
