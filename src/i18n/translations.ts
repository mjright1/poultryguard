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
    languages: ['en', 'lg', 'nyn', 'ttj'],
    note: 'Supports English, Luganda, Runyankole, and Rutooro.',
  },
  {
    code: 'KE',
    name: 'Kenya',
    languages: ['en'],
    note: 'English active; Swahili planned in future expansion.',
  },
  {
    code: 'TZ',
    name: 'Tanzania',
    languages: ['en'],
    note: 'English active; Swahili planned in future expansion.',
  },
  {
    code: 'RW',
    name: 'Rwanda',
    languages: ['en'],
    note: 'English active; Kinyarwanda planned in future expansion.',
  },
];

export const LANGUAGE_METADATA: Record<Language, LanguageMetadata> = {
  en: {
    code: 'en',
    label: 'English',
    nativeName: 'English',
    speechLocale: 'en-UG',
    voiceSupportNote: 'Browser Web Speech voice input/output supported where available.',
  },
  lg: {
    code: 'lg',
    label: 'Luganda',
    nativeName: 'Luganda',
    speechLocale: null,
    voiceSupportNote: 'Text interaction fully supported; browser speech recognition/synthesis varies by device.',
  },
  nyn: {
    code: 'nyn',
    label: 'Runyankole',
    nativeName: 'Runyankole',
    speechLocale: null,
    voiceSupportNote: 'Text interaction fully supported; browser speech synthesis not standard for Runyankole.',
  },
  ttj: {
    code: 'ttj',
    label: 'Rutooro',
    nativeName: 'Rutooro',
    speechLocale: null,
    voiceSupportNote: 'Text interaction fully supported; browser speech synthesis not standard for Rutooro.',
  },
};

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

export const translations: Record<Language, TranslationSet> = { en, lg, nyn, ttj };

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
