import type { CountryCode, Language } from '../api/types';

export interface CountryOption {
  code: CountryCode;
  name: string;
  languages: Language[];
  note: string;
}

export interface LanguageMetadata {
  code: Language;
  label: string;
  nativeName: string;
  speechLocale: string | null;
  voiceSupportNote: string;
}

export const COUNTRY_OPTIONS: CountryOption[] = [
  {
    code: 'UG',
    name: 'Uganda',
    languages: ['en', 'lg', 'nyn', 'ttj', 'ach', 'xog', 'sw'],
    note: 'Languages spoken: English, Luganda, Runyankole, Rutooro, Acholi, Lusoga, Kiswahili.',
  },
  {
    code: 'KE',
    name: 'Kenya',
    languages: ['en', 'sw', 'ki'],
    note: 'Languages spoken: English, Kiswahili, Gĩkũyũ (Kikuyu).',
  },
  {
    code: 'TZ',
    name: 'Tanzania',
    languages: ['sw', 'en'],
    note: 'Languages spoken: Kiswahili, English.',
  },
  {
    code: 'RW',
    name: 'Rwanda',
    languages: ['rw', 'en', 'fr', 'sw'],
    note: 'Languages spoken: Kinyarwanda, English, Français, Kiswahili.',
  },
  {
    code: 'NG',
    name: 'Nigeria',
    languages: ['en', 'ha', 'yo', 'ig'],
    note: 'Languages spoken: English, Hausa, Yoruba, Igbo.',
  },
  {
    code: 'GH',
    name: 'Ghana',
    languages: ['en', 'tw'],
    note: 'Languages spoken: English, Twi (Akan).',
  },
  {
    code: 'ET',
    name: 'Ethiopia',
    languages: ['am', 'om', 'en'],
    note: 'Languages spoken: Amharic, Afaan Oromo, English.',
  },
  {
    code: 'ZM',
    name: 'Zambia',
    languages: ['en', 'ny'],
    note: 'Languages spoken: English, Chinyanja.',
  },
];

export const LANGUAGE_METADATA: Record<Language, LanguageMetadata> = {
  en: {
    code: 'en',
    label: 'English',
    nativeName: 'English',
    speechLocale: 'en-UG',
    voiceSupportNote: 'Browser Web Speech voice input/output supported.',
  },
  lg: {
    code: 'lg',
    label: 'Luganda',
    nativeName: 'Luganda',
    speechLocale: null,
    voiceSupportNote: 'Active UI & LocalVoice text support; offline library supported.',
  },
  nyn: {
    code: 'nyn',
    label: 'Runyankole',
    nativeName: 'Runyankole',
    speechLocale: null,
    voiceSupportNote: 'Active UI & LocalVoice text support; offline library supported.',
  },
  ttj: {
    code: 'ttj',
    label: 'Rutooro',
    nativeName: 'Rutooro',
    speechLocale: null,
    voiceSupportNote: 'Active UI & LocalVoice text support; offline library supported.',
  },
  ach: {
    code: 'ach',
    label: 'Acholi (Luo)',
    nativeName: 'Leb Lango / Acholi',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry guidance support.',
  },
  xog: {
    code: 'xog',
    label: 'Lusoga',
    nativeName: 'Olusoga',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry guidance support.',
  },
  sw: {
    code: 'sw',
    label: 'Kiswahili',
    nativeName: 'Kiswahili',
    speechLocale: 'sw-KE',
    voiceSupportNote: 'Active UI & Swahili voice/text support where available.',
  },
  ki: {
    code: 'ki',
    label: 'Gĩkũyũ (Kikuyu)',
    nativeName: 'Gĩkũyũ',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  rw: {
    code: 'rw',
    label: 'Kinyarwanda',
    nativeName: 'Ikinyarwanda',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  fr: {
    code: 'fr',
    label: 'Français',
    nativeName: 'Français',
    speechLocale: 'fr-FR',
    voiceSupportNote: 'Active French UI & Web Speech support.',
  },
  ha: {
    code: 'ha',
    label: 'Hausa',
    nativeName: 'Hausa',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  yo: {
    code: 'yo',
    label: 'Yoruba',
    nativeName: 'Èdè Yorùbá',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  ig: {
    code: 'ig',
    label: 'Igbo',
    nativeName: 'Asụsụ Igbo',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  tw: {
    code: 'tw',
    label: 'Twi (Akan)',
    nativeName: 'Twi',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  am: {
    code: 'am',
    label: 'Amharic (አማርኛ)',
    nativeName: 'አማርኛ',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  om: {
    code: 'om',
    label: 'Afaan Oromo',
    nativeName: 'Afaan Oromo',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
  ny: {
    code: 'ny',
    label: 'Chinyanja',
    nativeName: 'Chichewa / Chinyanja',
    speechLocale: null,
    voiceSupportNote: 'Active UI & poultry terminology support.',
  },
};

export const ALL_ACTIVE_LANGUAGES = Object.keys(LANGUAGE_METADATA) as Language[];

export function isSupportedLanguage(value: unknown): value is Language {
  return typeof value === 'string' && value in LANGUAGE_METADATA;
}

export function isSupportedCountry(value: unknown): value is CountryCode {
  return typeof value === 'string' && COUNTRY_OPTIONS.some((c) => c.code === value);
}

export type TranslationKey =
  | 'overview' | 'flocks' | 'eggs' | 'predict' | 'traceability' | 'partners' | 'sync' | 'settings'
  | 'houses' | 'alerts' | 'farmGeo' | 'weather' | 'reports' | 'analytics' | 'market' | 'knowledge'
  | 'cooperative' | 'sensors' | 'finance' | 'admin' | 'monitoring' | 'farmTools' | 'administration'
  | 'workspace' | 'connections' | 'farmOperations' | 'goodMorning' | 'overviewSubtitle'
  | 'todayAtFarm' | 'activeFlocks' | 'todaysEggs' | 'feedRemaining' | 'openTasks'
  | 'addFlock' | 'recordCollection' | 'viewAllFlocks' | 'captureCollection' | 'saveCollection'
  | 'saveChanges' | 'reviewCapture' | 'manageAccess' | 'newDisclosure' | 'managePartners'
  | 'recordHealthEvent' | 'resolveConflict' | 'syncNow' | 'saveSettings' | 'resetDemo'
  | 'localOnly' | 'country' | 'language' | 'units' | 'notifications' | 'offlineMode' | 'profile'
  | 'overviewDescription' | 'flocksDescription' | 'eggsDescription' | 'predictDescription'
  | 'traceabilityDescription' | 'partnersDescription' | 'syncDescription' | 'settingsDescription'
  | 'appTheme' | 'themeSystem' | 'themeLight' | 'themeDark' | 'metricUnits' | 'imperialUnits'
  | 'farmStatus' | 'allFlocks' | 'allBatches' | 'auditHistory' | 'recentActivity' | 'partnerDirectory'
  | 'healthEvents' | 'inventory' | 'data' | 'loading' | 'empty' | 'error' | 'tryAgain' | 'retry'
  | 'noRecords' | 'createFirstRecord' | 'noResults' | 'systemStatus' | 'simulated'
  | 'localVoice' | 'localVoiceSubtitle' | 'askQuestion' | 'submitQuestion' | 'voiceInput' | 'readAloud'
  | 'offlineResources' | 'saveOffline' | 'savedOffline' | 'removeOffline' | 'onlineOnlyNotice'
  | 'vetDisclaimer' | 'herbalGuidanceHeading' | 'validationRequired' | 'syncWarningInstruction';

type TranslationSet = Record<TranslationKey, string>;

const en: TranslationSet = {
  overview: 'Overview', flocks: 'Flocks', eggs: 'Egg ledger', predict: 'Flock predict',
  traceability: 'Traceability', partners: 'FLOCKORA Connect', sync: 'Offline sync', settings: 'Settings',
  houses: 'Poultry houses', alerts: 'Alerts', farmGeo: 'Farm geo', weather: 'Weather',
  reports: 'Reports', analytics: 'Analytics', market: 'Poultry market', knowledge: 'Knowledge centre',
  cooperative: 'Cooperative', sensors: 'Sensor management', finance: 'Finance', admin: 'Admin',
  monitoring: 'Monitoring & insight', farmTools: 'Ecosystem & services', administration: 'Administration',
  workspace: 'Farm workspace', connections: 'Connections', farmOperations: 'Farm operations',
  goodMorning: 'Good morning', overviewSubtitle: 'A clear view of today’s farm operations.',
  todayAtFarm: 'TODAY AT YOUR FARM · KAMPALA, UGANDA', activeFlocks: 'Active flocks',
  todaysEggs: 'Today’s eggs', feedRemaining: 'Feed remaining', openTasks: 'Open tasks',
  addFlock: 'Add flock', recordCollection: 'Record collection', viewAllFlocks: 'View all flocks',
  captureCollection: 'Capture a collection', saveCollection: 'Save collection', saveChanges: 'Save changes',
  reviewCapture: 'Review capture', manageAccess: 'Manage data access', newDisclosure: 'New disclosure',
  managePartners: 'Manage partners', recordHealthEvent: 'Record health event', resolveConflict: 'Resolve conflict',
  syncNow: 'Sync ready records', saveSettings: 'Save settings', resetDemo: 'Reset workspace',
  localOnly: 'Local-only workspace', country: 'Country', language: 'Language', units: 'Units',
  notifications: 'Notifications', offlineMode: 'Offline mode', profile: 'Farm profile',
  overviewDescription: 'Monitor flocks, collections, feed, and farm priorities.',
  flocksDescription: 'Track your birds, production, health events, and reviewable captures.',
  eggsDescription: 'Capture collections, reconcile lots, and preserve a local audit trail.',
  predictDescription: 'Review planning estimates alongside real farm observations.',
  traceabilityDescription: 'Choose what records are shared, with whom, and for what purpose.',
  partnersDescription: 'Review organizations and prepare purpose-limited connection requests.',
  syncDescription: 'Manage offline activity and resolve record conflicts on this device.',
  settingsDescription: 'Select country, language, measurement units, notifications, and local preferences.',
  appTheme: 'Appearance', themeSystem: 'Use device setting', themeLight: 'Light', themeDark: 'Dark',
  metricUnits: 'Birds · kg · eggs', imperialUnits: 'Birds · lb · eggs',
  farmStatus: 'Farm status', allFlocks: 'All flocks', allBatches: 'Collection log', auditHistory: 'Audit history',
  recentActivity: 'Recent activity', partnerDirectory: 'Partner directory', healthEvents: 'Health events',
  inventory: 'Flock inventory', data: 'Data', loading: 'Loading', empty: 'Empty', error: 'Error',
  tryAgain: 'Try again', retry: 'Retry', noRecords: 'No records to show', createFirstRecord: 'Create the first record',
  noResults: 'No matching records', systemStatus: 'All systems operational', simulated: 'Local workflow · no external connection',
  localVoice: 'LocalVoice',
  localVoiceSubtitle: 'Multilingual poultry guidance, offline learning packs, and reviewed herbal references.',
  askQuestion: 'Ask a poultry management question',
  submitQuestion: 'Ask LocalVoice',
  voiceInput: 'Voice input',
  readAloud: 'Read aloud',
  offlineResources: 'Offline educational library',
  saveOffline: 'Save for offline use',
  savedOffline: 'Saved offline',
  removeOffline: 'Remove offline copy',
  onlineOnlyNotice: 'Online AI Assistant requires an active backend AI connection; offline library packs work without internet.',
  vetDisclaimer: 'LocalVoice and herbal references are educational only and never replace a qualified veterinarian.',
  herbalGuidanceHeading: 'Reviewed Herbal & Natural Practices',
  validationRequired: 'Please complete all required fields before saving.',
  syncWarningInstruction: 'Locally saved records are never discarded if synchronization fails; resolve conflicts before syncing.',
};

const lg: TranslationSet = {
  overview: 'Eby’awamu', flocks: 'Ebibinja by’enkoko', eggs: 'Ebiwandiiko by’amagi', predict: 'Okuteebereza',
  traceability: 'Okulondoola', partners: 'Enkolagana ya FLOCKORA', sync: 'Okutusa ebikwata', settings: 'Enteekateeka',
  houses: 'Amayumba g’enkoko', alerts: 'Obulabula', farmGeo: 'Ekifo kya faamu', weather: 'Obudde',
  reports: 'Lipoota', analytics: 'Okwekenneenya', market: 'Akatale k’enkoko', knowledge: 'Ekifo ky’okuyiga',
  cooperative: 'Koperative', sensors: 'Ebipima', finance: 'Eby’ensimbi', admin: 'Abaddukanya',
  monitoring: 'Okulondoola n’okutegeera', farmTools: 'Obuweereza bw’ekibiina', administration: 'Okuddukanya',
  workspace: 'Ekifo ky’omulimu', connections: 'Enkolagana', farmOperations: 'Emirimu gya faamu',
  goodMorning: 'Wasuze otya', overviewSubtitle: 'Weetegereze emirimu gya faamu egy’olunaku luno.',
  todayAtFarm: 'LEERO KU FAAMU YO · KAMPALA, UGANDA', activeFlocks: 'Ebibinja ebikola',
  todaysEggs: 'Amagi ga leero', feedRemaining: 'Emmere esigaddeyo', openTasks: 'Emirimu egikyaliwo',
  addFlock: 'Yongera ekibinja', recordCollection: 'Wandiika okukungula', viewAllFlocks: 'Laba ebibinja byonna',
  captureCollection: 'Wandiika okukungula amagi', saveCollection: 'Tereka okukungula', saveChanges: 'Tereka enkyukakyuka',
  reviewCapture: 'Kebera okubala', manageAccess: 'Fuga okufuna ebikwata', newDisclosure: 'Yongera okukkiriza',
  managePartners: 'Fuga abakozi', recordHealthEvent: 'Wandiika ku bulamu', resolveConflict: 'Gonjoola obutakkaanya',
  syncNow: 'Tusa ebikwata ebitegeerekese', saveSettings: 'Tereka enteekateeka', resetDemo: 'Zzaawo eby’okulabirako',
  localOnly: 'Ekifo kino kya ku kyuma kino', country: 'Eggwanga', language: 'Olulimi', units: 'Ebipimo',
  notifications: 'Obubaka', offlineMode: 'Embeera etali ku yintaneeti', profile: 'Ebikwata ku faamu',
  overviewDescription: 'Londoola enkoko, amagi, emmere, n’emirimu egikulembera.',
  flocksDescription: 'Goberera enkoko zo, okubiika amagi, obulamu, n’okukebera okubala.',
  eggsDescription: 'Wandiika okukungula amagi, ogegereze emiwendo, era otereke ebiwandiiko.',
  predictDescription: 'Kebera okuteebereza kw’okutegeka wamu n’ebikwata ebituufu ku faamu.',
  traceabilityDescription: 'Londa ebikwata ebigabanyizibwa, ani abifuna, era ku nsonga ki.',
  partnersDescription: 'Kebera ebibiina n’okukola okusaba kw’enkolagana okulina ekigendererwa.',
  syncDescription: 'Fuga emirimu egitali ku yintaneeti era ogonjoole obutakkaanya ku kyuma kino.',
  settingsDescription: 'Londa eggwanga, olulimi, ebipimo, obubaka, n’enteekateeka ez’omu kitundu.',
  appTheme: 'Endabika', themeSystem: 'Kozesa enteekateeka y’ekyuma', themeLight: 'Ekitangaala', themeDark: 'Ekizikiza',
  metricUnits: 'Enkoko · kg · amagi', imperialUnits: 'Enkoko · lb · amagi',
  farmStatus: 'Embeera ya faamu', allFlocks: 'Ebibinja byonna', allBatches: 'Olukalala lw’amagi', auditHistory: 'Ebyafaayo by’okukebera',
  recentActivity: 'Emirimu egya kaakano', partnerDirectory: 'Olukalala lw’abakozi', healthEvents: 'Ebikwata ku bulamu',
  inventory: 'Omuwendo gw’enkoko', data: 'Ebikwata', loading: 'Kitikkibwa', empty: 'Tekiriimu', error: 'Ensobi',
  tryAgain: 'Ddamu ogezeeko', retry: 'Gezaako nate', noRecords: 'Tewali biwandiiko biragibwa', createFirstRecord: 'Kola ekiwandiiko ekisooka',
  noResults: 'Tewali biwandiiko bikwatagana', systemStatus: 'Ensengekera zonna zikola bulungi', simulated: 'Omulimu gw’omu kitundu · tewali yintaneeti',
  localVoice: 'LocalVoice (Eddoboozi ly’Omu Kitundu)',
  localVoiceSubtitle: 'Obuyambi bw’ennimi nnyingi, eby’okuyiga ebitayagala yintaneeti, n’eddagala ly’omuddo erikebereddwa.',
  askQuestion: 'Buuza ekibuuzo ku kulunda enkoko',
  submitQuestion: 'Buuza LocalVoice',
  voiceInput: 'Yogera mu ddoboozi',
  readAloud: 'Soma mu ddoboozi',
  offlineResources: 'Etterekero ly’okuyiga eritali ku yintaneeti',
  saveOffline: 'Tereka awatali yintaneeti',
  savedOffline: 'Kiterekeddwa awatali yintaneeti',
  removeOffline: 'Ggyawo ekiterekeddwa',
  onlineOnlyNotice: 'Omuyambi wa AI omukulu yeetaaga yintaneeti; ebitabo ebiterekeddwa bikola awatali yintaneeti.',
  vetDisclaimer: 'LocalVoice n’ebikwata ku muddo bya kuyigiriza byokka era tebiddira musawo w’ebisolo omutendeke mu bigere.',
  herbalGuidanceHeading: 'Enkola z’Omuddo ez’Obutonde Ezikebereddwa',
  validationRequired: 'Jjuza ebisabibwa byonna nga tonnatereka.',
  syncWarningInstruction: 'Ebiwandiiko ebiterekeddwa ku kyuma tebisangulwa okutusa bwe kulema; gonjoola obutakkaanya nga tonnatuma.',
};

const nyn: TranslationSet = {
  overview: 'Okureeba byona', flocks: 'Ebitebe by’enkoko', eggs: 'Eby’okubara amagi', predict: 'Okuteebereza',
  traceability: 'Okukurata', partners: 'Enkoragana ya FLOCKORA', sync: 'Okutuma ebikwatibwaho', settings: 'Enteekateeka',
  houses: 'Enju z’enkoko', alerts: 'Okurabura', farmGeo: 'Ekibanja kya faamu', weather: 'Obwire',
  reports: 'Ripoota', analytics: 'Okwegyesa ebikwatibwaho', market: 'Akatale k’enkoko', knowledge: 'Ekicweka ky’okwega',
  cooperative: 'Koperative', sensors: 'Eby’okupima', finance: 'Eby’esente', admin: 'Abakuru',
  monitoring: 'Okulondoola n’okwetegyereza', farmTools: 'Obuheereza bw’ekibiina', administration: 'Okutegeka',
  workspace: 'Omwanya gw’emirimo', connections: 'Enkoragana', farmOperations: 'Emirimo ya faamu',
  goodMorning: 'Oraire ota', overviewSubtitle: 'Reeba emirimo ya faamu eya hati.',
  todayAtFarm: 'HATI AHA FAAMU YAAWE · KAMPALA, UGANDA', activeFlocks: 'Ebitebe ebiriho',
  todaysEggs: 'Amagi ga hati', feedRemaining: 'Emere esigaire', openTasks: 'Emirimo etakahweire',
  addFlock: 'Ongyeraho ekitebe', recordCollection: 'Handika amagi', viewAllFlocks: 'Reeba ebitebe byona',
  captureCollection: 'Handika okujunira amagi', saveCollection: 'Bika okujunira', saveChanges: 'Bika empinduka',
  reviewCapture: 'Reeba okubara', manageAccess: 'Tegeka okuhika aha makuru', newDisclosure: 'Ongyeraho okuhayo',
  managePartners: 'Tegeka abanywani', recordHealthEvent: 'Handika eby’obuzima', resolveConflict: 'Mara obutaikirizana',
  syncNow: 'Tuma ebikwatibwaho', saveSettings: 'Bika enteekateeka', resetDemo: 'Garura eby’okureeberaho',
  localOnly: 'Omurimo oguri aha kyuma kino', country: 'Eihanga', language: 'Orurimi', units: 'Ebipimo',
  notifications: 'Obuhandiike', offlineMode: 'Omutimbagano gutariho', profile: 'Ebikwata aha faamu',
  overviewDescription: 'Reeberera enkoko, amagi, emere, n’emirimo emikuru ya faamu.',
  flocksDescription: 'Kurata enkoko zaawe, okubiika amagi, obuzima, n’okubara okurikugyezibwa.',
  eggsDescription: 'Handika okujunira amagi, oshoboorore emibaro, kandi obike ebyafaayo.',
  predictDescription: 'Reeba okuteebereza kw’okuteekateeka hamwe n’ebyahandiikirwe aha faamu.',
  traceabilityDescription: 'Toorana ebikwatibwaho ebirikugabwa, oha orikubitunga, n’ahabw’enki.',
  partnersDescription: 'Shwijuma ebitongore kandi oteekateeke okushaba kw’enkoragana eine ekigyendererwa.',
  syncDescription: 'Tegeka emirimo etari aha mutimbagano kandi omare obutaikirizana aha kyuma kino.',
  settingsDescription: 'Toorana eihanga, orurimi, ebipimo, obuhandiike, n’enteekateeka zaawe.',
  appTheme: 'Okureebeka', themeSystem: 'Kozesa enteekateeka y’ekyuma', themeLight: 'Omushana', themeDark: 'Omwirima',
  metricUnits: 'Enkoko · kg · amagi', imperialUnits: 'Enkoko · lb · amagi',
  farmStatus: 'Embeera ya faamu', allFlocks: 'Ebitebe byona', allBatches: 'Ebihandiikirwe by’amagi', auditHistory: 'Ebyafaayo by’okushwijuma',
  recentActivity: 'Emirimo ya hati', partnerDirectory: 'Orukarara rw’abanywani', healthEvents: 'Eby’obuzima',
  inventory: 'Omuhendo gw’enkoko', data: 'Amakuru', loading: 'Kiriyo nikijurira', empty: 'Tiharimu kintu', error: 'Enshobi',
  tryAgain: 'Garukamu ogyezeho', retry: 'Gyezaho kandi', noRecords: 'Tihariho bihandiikirwe', createFirstRecord: 'Kora ekihandiikirwe ky’okubanza',
  noResults: 'Tihariho birikwikirizana', systemStatus: 'Ebyoma byona nibikora gye', simulated: 'Omurimo gwa hano · tihariho mutimbagano',
  localVoice: 'LocalVoice (Eiraka ry’Ekicweka)',
  localVoiceSubtitle: 'Obuhwezi bw’endimi nyingi, ebitabo by’okwega bitarikwenda mutimbagano, n’emibazi y’obuhangwa eshwijumirwe.',
  askQuestion: 'Buuza ekibuuzo aha kulunda enkoko',
  submitQuestion: 'Buuza LocalVoice',
  voiceInput: 'Gamba omu iraka',
  readAloud: 'Shoma omu iraka',
  offlineResources: 'Eiterekero ry’okwega ritarikwenda mutimbagano',
  saveOffline: 'Bika ahatariho mutimbagano',
  savedOffline: 'Kibikirwe ahatariho mutimbagano',
  removeOffline: 'Ihamu ekibikirwe',
  onlineOnlyNotice: 'Omuyambi wa AI omukuru nayenda omutimbagano; ebitabo ebikibikirwe nibikora ahatariho mutimbagano.',
  vetDisclaimer: 'LocalVoice n’amakuru g’emibazi y’ebiti n’eby’okwegyesa kusha kandi tibirikudira omushaho w’amatungo omukugu.',
  herbalGuidanceHeading: 'Emikozesere y’Emibazi y’Obuhangwa Eshwijumirwe',
  validationRequired: 'Jjuza ebirikwetengyesa byona otakabikire.',
  syncWarningInstruction: 'Ebihandiikirwe aha kyuma tibirikunagwa okutuma kwaba kwarema; mara obutaikirizana otakatumire.',
};

const ttj: TranslationSet = {
  overview: 'Okurora byona', flocks: 'Ebitebe by’enkoko', eggs: 'Ebihandiiko by’amahuli', predict: 'Okuteebereza',
  traceability: 'Okuhondera', partners: 'Enkoragana ya FLOCKORA', sync: 'Okutuma ebikwatwaho', settings: 'Entekaniza',
  houses: 'Enju z’enkoko', alerts: 'Okurabura', farmGeo: 'Ekibanja kya faamu', weather: 'Obwire',
  reports: 'Ripoota', analytics: 'Okwekenneenya', market: 'Akatale k’enkoko', knowledge: 'Ekiikaro ky’okwega',
  cooperative: 'Koperative', sensors: 'Eby’okupima', finance: 'Eby’esente', admin: 'Abakuru',
  monitoring: 'Okulindira n’okwetegereza', farmTools: 'Obuheereza bw’ekitebe', administration: 'Okuddukanya',
  workspace: 'Omwanya gw’emirimo', connections: 'Enkoragana', farmOperations: 'Emirimo ya faamu',
  goodMorning: 'Oraire ota', overviewSubtitle: 'Rora emirimo ya faamu eya leero.',
  todayAtFarm: 'LEERO AHA FAAMU YAAWE · KAMPALA, UGANDA', activeFlocks: 'Ebitebe ebiriho',
  todaysEggs: 'Amahuli ga leero', feedRemaining: 'Ebyokulya bisigaire', openTasks: 'Emirimo etakahweire',
  addFlock: 'Ongyeraho ekitebe', recordCollection: 'Handika amahuli', viewAllFlocks: 'Rora ebitebe byona',
  captureCollection: 'Handika okusorooza amahuli', saveCollection: 'Bika okusorooza', saveChanges: 'Bika empinduka',
  reviewCapture: 'Kebera okubara', manageAccess: 'Lema okuhika aha makuru', newDisclosure: 'Ongyeraho okuhayo',
  managePartners: 'Lema abanywani', recordHealthEvent: 'Handika eby’obwomeezi', resolveConflict: 'Gonjoora obutaikirizana',
  syncNow: 'Tuma ebikwatwaho ebitekaniziibwe', saveSettings: 'Bika entekaniza', resetDemo: 'Garura eby’okurorwaho',
  localOnly: 'Omurimo oguli aha kyuma kinu', country: 'Ihanga', language: 'Orulimi', units: 'Ebipimo',
  notifications: 'Obukwenda', offlineMode: 'Omutimbagano gutaliho', profile: 'Ebikwata aha faamu',
  overviewDescription: 'Lindira enkoko, amahuli, ebyokulya, n’emirimo emikuru ya faamu.',
  flocksDescription: 'Hondera enkoko zaawe, okubiika amahuli, obwomeezi, n’okubara okurukukeberebwa.',
  eggsDescription: 'Handika okusorooza amahuli, ogegereze emibaro, kandi obike ebyafaayo.',
  predictDescription: 'Rora okuteebereza kw’okutekaniza hamu n’ebihandiiko ebihikire aha faamu.',
  traceabilityDescription: 'Komamu ebikwatwaho ebirukugabwa, oha arukubitunga, kandi habwaki.',
  partnersDescription: 'Kebera ebitongore kandi otekanize okusaba kw’enkoragana okwine ekigendererwa.',
  syncDescription: 'Lema emirimo etali aha mutimbagano kandi ogonjoore obutaikirizana aha kyuma kinu.',
  settingsDescription: 'Komamu ihanga, orulimi, ebipimo, obukwenda, n’entekaniza zaawe.',
  appTheme: 'Okuzooka', themeSystem: 'Kozesa entekaniza y’ekyuma', themeLight: 'Omusana', themeDark: 'Omuirimya',
  metricUnits: 'Enkoko · kg · amahuli', imperialUnits: 'Enkoko · lb · amahuli',
  farmStatus: 'Embeera ya faamu', allFlocks: 'Ebitebe byona', allBatches: 'Ebihandiiko by’amahuli', auditHistory: 'Ebyafaayo by’okukebera',
  recentActivity: 'Emirimo ya hati', partnerDirectory: 'Orukarara rw’abanywani', healthEvents: 'Eby’obwomeezi',
  inventory: 'Omuhendo gw’enkoko', data: 'Amakuru', loading: 'Kiriyo nikijura', empty: 'Tiharumu kintu', error: 'Ensobi',
  tryAgain: 'Garukamu ogyezeho', retry: 'Gyezaho kandi', noRecords: 'Tiharoho bihandiiko', createFirstRecord: 'Kora ekihandiiko ky’okubanza',
  noResults: 'Tiharoho birukwikirizana', systemStatus: 'Ebyoma byona nibikora kurungi', simulated: 'Omurimo gwa hanu · tiharoho mutimbagano',
  localVoice: 'LocalVoice (Iraka ly’Ekicweka)',
  localVoiceSubtitle: 'Obukonyezi bw’endimi nyingi, ebitabu by’okwega bitarukwenda mutimbagano, n’emibazi y’obuhangwa ekeberebwa.',
  askQuestion: 'Buuza ekikaguzo aha kulinda enkoko',
  submitQuestion: 'Buuza LocalVoice',
  voiceInput: 'Gamba omu iraka',
  readAloud: 'Soma omu iraka',
  offlineResources: 'Eiterekero ly’okwega ritarukwenda mutimbagano',
  saveOffline: 'Bika ahataliho mutimbagano',
  savedOffline: 'Kibikirwe ahataliho mutimbagano',
  removeOffline: 'Ihamu ekibikirwe',
  onlineOnlyNotice: 'Omukonyezi wa AI omukuru nayenda omutimbagano; ebitabu ebikibikirwe nibikora ahataliho mutimbagano.',
  vetDisclaimer: 'LocalVoice n’amakuru g’emibazi y’ebiti n’eby’okwegesa kyonka kandi tibirukudira omusawo w’ebisoro omukugu.',
  herbalGuidanceHeading: 'Emikozesere y’Emibazi y’Obuhangwa Ekeberebwa',
  validationRequired: 'Jjuza ebirukwetagisibwa byona otakabikire.',
  syncWarningInstruction: 'Ebihandiiko aha kyuma tibirukunagwa okutuma kwaba kulemere; gonjoora obutaikirizana otakatumire.',
};

function buildRegionalSet(overrides: Partial<TranslationSet>): TranslationSet {
  return { ...en, ...overrides };
}

const sw: TranslationSet = buildRegionalSet({
  overview: 'Muhtasari', flocks: 'Makundi ya Kuku', eggs: 'Daftari la Mayai', predict: 'Utabiri wa Kundi',
  traceability: 'Ufuatiliaji', partners: 'FLOCKORA Connect', sync: 'Usawazishaji', settings: 'Mipangilio',
  houses: 'Mabanda ya Kuku', alerts: 'Tahadhari', farmGeo: 'Ramani ya Shamba', weather: 'Hali ya Hewa',
  reports: 'Ripoti', analytics: 'Takwimu', market: 'Soko la Kuku', knowledge: 'Kituo cha Elimu',
  cooperative: 'Ushirika', sensors: 'Vifaa & Sensa', finance: 'Fedha & Mikopo', admin: 'Utawala',
  goodMorning: 'Habari za asubuhi', overviewSubtitle: 'Muonekano wazi wa shughuli za shamba leo.',
  todayAtFarm: 'LEO SHAMBANI KWAKO', activeFlocks: 'Makundi Hai', todaysEggs: 'Mayai ya Leo',
  feedRemaining: 'Chakula Kilichobaki', openTasks: 'Kazi Wazi', addFlock: 'Ongeza Kundi',
  recordCollection: 'Rekodi Mayai', viewAllFlocks: 'Tazama Makundi Yote', country: 'Nchi',
  language: 'Lugha', units: 'Vipimo', notifications: 'Arifa', offlineMode: 'Hali ya Nje ya Mtandao',
  profile: 'Wasifu wa Shamba', saveSettings: 'Hifadhi Mipangilio', systemStatus: 'Mifumo yote iko tayari',
  localVoice: 'LocalVoice (Msaidizi wa Sauti)', localVoiceSubtitle: 'Mwongozo wa ufugaji kuku kwa lugha nyingi na maktaba ya nje ya mtandao.',
  submitQuestion: 'Uliza LocalVoice', vetDisclaimer: 'LocalVoice na taarifa za mitishamba ni kwa elimu tu na hazichukui nafasi ya daktari wa mifugo.',
});

const rw: TranslationSet = buildRegionalSet({
  overview: 'Incamake', flocks: 'Imikumbi y’Inkoko', eggs: 'Igitabo cy’Amagi', predict: 'Iteganyamikorere',
  traceability: 'Ikurikirana', partners: 'Abafatanyabikorwa', sync: 'Guhuza Amakuru', settings: 'Igenamiterere',
  houses: 'Inzu z’Inkoko', alerts: 'Imenyesha', farmGeo: 'Ikarita y’Umurima', weather: 'Ikirere',
  reports: 'Raporo', analytics: 'Isesengura', market: 'Isoko ry’Inkoko', knowledge: 'Ubumenyi',
  goodMorning: 'Mwaramutse', overviewSubtitle: 'Reba imikorere y’ubworozi bwawe uyu munsi.',
  todayAtFarm: 'UYU MUNSI MU BWOROZI', activeFlocks: 'Imikumbi Ikora', todaysEggs: 'Amagi y’Uyu Munsi',
  addFlock: 'Ongeramo Umukumbi', recordCollection: 'Andika Amagi', country: 'Igihugu', language: 'Ururimi',
  saveSettings: 'Bika Igenamiterere', vetDisclaimer: 'LocalVoice itanga inyigisho gusa; ntishobora gusimbura muganga w’amatungo.',
});

const fr: TranslationSet = buildRegionalSet({
  overview: 'Tableau de bord', flocks: 'Bandes avicoles', eggs: 'Registre des œufs', predict: 'Prévisions',
  traceability: 'Traçabilité', partners: 'FLOCKORA Connect', sync: 'Synchronisation', settings: 'Paramètres',
  houses: 'Poulaillers', alerts: 'Alertes', farmGeo: 'Carte de la ferme', weather: 'Météo',
  reports: 'Rapports', analytics: 'Analyses', market: 'Marché avicole', knowledge: 'Centre de savoir',
  goodMorning: 'Bonjour', overviewSubtitle: 'Vue claire des opérations de votre élevage aujourd’hui.',
  todayAtFarm: 'AUJOURD’HUI À LA FERME', activeFlocks: 'Bandes actives', todaysEggs: 'Œufs aujourd’hui',
  addFlock: 'Ajouter une bande', recordCollection: 'Enregistrer la collecte', country: 'Pays', language: 'Langue',
  saveSettings: 'Enregistrer', vetDisclaimer: 'LocalVoice est purement éducatif et ne remplace jamais un vétérinaire qualifié.',
});

const ach: TranslationSet = buildRegionalSet({
  overview: 'Neno Ducu', flocks: 'Dul Gweno', eggs: 'Coyo Tong', settings: 'Yiko Tere',
  houses: 'Ot Gweno', weather: 'Kit Piny', market: 'Cuk Gweno', goodMorning: 'Ibuto maber',
  country: 'Lobo', language: 'Leb', addFlock: 'Med Dul Gweno', recordCollection: 'Co Tong Gweno',
});

const xog: TranslationSet = buildRegionalSet({
  overview: 'Eby’okufumiiriza', flocks: 'Ebikunja by’enkoko', eggs: 'Ebiwandiiko by’amagi', settings: 'Enteekateeka',
  houses: 'Enju z’enkoko', weather: 'Obudde', market: 'Akatale', goodMorning: 'Wasuze otya',
  country: 'Ensi', language: 'Olulimi', addFlock: 'Yongera ekikunja', recordCollection: 'Wandiika amagi',
});

const ki: TranslationSet = buildRegionalSet({
  overview: 'Mũhari', flocks: 'Ndũrũme cia Ngũkũ', eggs: 'Matumbĩ', settings: 'Mĩbango',
  houses: 'Nyũmba cia Ngũkũ', weather: 'Rĩera', market: 'Thoko', goodMorning: 'Wĩ mwega',
  country: 'Bũrũri', language: 'Rũthiomi', addFlock: 'Ongera Ngũkũ', recordCollection: 'Andĩka Matumbĩ',
});

const ha: TranslationSet = buildRegionalSet({
  overview: 'Taƙaitawa', flocks: 'Garken Kaji', eggs: 'Littafin Ƙwai', settings: 'Saituna',
  houses: 'Gidan Kaji', weather: 'Yanayi', market: 'Kasuwa', goodMorning: 'Barka da safiya',
  country: 'Ƙasa', language: 'Harshe', addFlock: 'Ƙara Kaji', recordCollection: 'Rubuta Ƙwai',
});

const yo: TranslationSet = buildRegionalSet({
  overview: 'Àkópọ̀', flocks: 'Agbo Adìyẹ', eggs: 'Àkọsílẹ̀ Ẹyin', settings: 'Ètò',
  houses: 'Ilé Adìyẹ', weather: 'Ojú Ọjọ́', market: 'Ọjà', goodMorning: 'Ẹ káàárọ̀',
  country: 'Orílẹ̀-èdè', language: 'Èdè', addFlock: 'Fi Adìyẹ Kún', recordCollection: 'Kọ Ẹyin Sílẹ̀',
});

const ig: TranslationSet = buildRegionalSet({
  overview: 'Nchịkọta', flocks: 'Ìgwè Ọkụkọ', eggs: 'Ndekọ Àkwá', settings: 'Ntọala',
  houses: 'Ụlọ Ọkụkọ', weather: 'Ihu Igwe', market: 'Ahịa', goodMorning: 'Ụtụtụ ọma',
  country: 'Obodo', language: 'Asụsụ', addFlock: 'Tinye Ọkụkọ', recordCollection: 'Detuo Àkwá',
});

const tw: TranslationSet = buildRegionalSet({
  overview: 'Nhyiamu', flocks: 'Nkoko Kuw', eggs: 'Nkesua Nhoma', settings: 'Nhyehyɛe',
  houses: 'Nkoko Dan', weather: 'Wiem Tebea', market: 'Gua', goodMorning: 'Maakye',
  country: 'Ɔman', language: 'Kasa', addFlock: 'Fa Nkoko Ka Ho', recordCollection: 'Kyerɛw Nkesua',
});

const am: TranslationSet = buildRegionalSet({
  overview: 'አጠቃላይ እይታ', flocks: 'የዶሮ መንጋዎች', eggs: 'የእንቁላል መዝገብ', settings: 'ቅንብሮች',
  houses: 'የዶሮ ቤቶች', weather: 'የአየር ሁኔታ', market: 'ገበያ', goodMorning: 'እንደምን አደሩ',
  country: 'ሀገር', language: 'ቋንቋ', addFlock: 'መንጋ ጨምር', recordCollection: 'እንቁላል መዝግብ',
});

const om: TranslationSet = buildRegionalSet({
  overview: 'Cuunfaa', flocks: 'Hoomaa Lukkuu', eggs: 'Galmee Hanqaaquu', settings: 'Qindaa’ina',
  houses: 'Mana Lukkuu', weather: 'Haala Qilleensaa', market: 'Gabaa', goodMorning: 'Akkam bultee',
  country: 'Biyya', language: 'Afaan', addFlock: 'Hoomaa Dabali', recordCollection: 'Hanqaaquu Galmeessi',
});

const ny: TranslationSet = buildRegionalSet({
  overview: 'Chidule', flocks: 'Nkhuku', eggs: 'Mazira', settings: 'Zokonda',
  houses: 'Khola la Nkhuku', weather: 'Nyengo', market: 'Msika', goodMorning: 'Mwadzuka bwanji',
  country: 'Dziko', language: 'Chiyankhulo', addFlock: 'Onjezani Nkhuku', recordCollection: 'Lembani Mazira',
});

export const translations: Record<Language, TranslationSet> = {
  en, lg, nyn, ttj, ach, xog, sw, ki, rw, fr, ha, yo, ig, tw, am, om, ny,
};

export function t(language: Language, key: TranslationKey): string {
  const dict = translations[language];
  const value = dict?.[key];
  if (typeof value === 'string' && value.trim().length > 0) {
    return value;
  }
  // Never silently display English when a non-English translation is missing
  if (language !== 'en') {
    return `[Missing ${LANGUAGE_METADATA[language].label} translation: ${en[key]}]`;
  }
  return en[key];
}

/**
 * Resolves a runtime localized map without silently falling back to English.
 */
export function resolveLocalizedText(
  language: Language,
  localized: Partial<Record<Language, string>>,
): { text: string; missingTranslation: boolean } {
  const candidate = localized[language]?.trim();
  if (candidate) {
    return { text: candidate, missingTranslation: false };
  }
  const enRef = localized.en?.trim() ?? '';
  if (language === 'en') {
    return { text: enRef, missingTranslation: !enRef };
  }
  return {
    text: `[Missing ${LANGUAGE_METADATA[language].label} translation — EN reference]: ${enRef}`,
    missingTranslation: true,
  };
}

export function getLanguagesForCountry(country: CountryCode): Language[] {
  return COUNTRY_OPTIONS.find((c) => c.code === country)?.languages ?? ['en'];
}
