import type { Language } from '../api/types';

export type LocalVoiceTopic =
  | 'feeding'
  | 'brooding'
  | 'housing'
  | 'vaccination'
  | 'biosecurity'
  | 'poultry_health'
  | 'egg_production'
  | 'broiler_production'
  | 'farm_management'
  | 'market_preparation'
  | 'record_keeping';

export const LOCALVOICE_TOPICS: { id: LocalVoiceTopic; labels: Partial<Record<Language, string>> }[] = [
  { id: 'feeding', labels: { en: 'Feeding & nutrition', lg: 'Okuliisa n’ebiriisa', nyn: 'Okuriisa n’ebiriisa', ttj: 'Okuliisa n’ebiriisa', sw: 'Lishe na Chakula', rw: 'Imirire y’Inkoko', fr: 'Alimentation & nutrition' } },
  { id: 'brooding', labels: { en: 'Brooding', lg: 'Okubikka obwana bw’enkoko', nyn: 'Okukuuma obwana bw’enkoko', ttj: 'Okulinda obwana bw’enkoko', sw: 'Uleaji wa Vifaranga', rw: 'Kurera Imishwi', fr: 'Démarrage des poussins' } },
  { id: 'housing', labels: { en: 'Housing', lg: 'Amayumba g’enkoko', nyn: 'Enju z’enkoko', ttj: 'Enju z’enkoko', sw: 'Mabanda ya Kuku', rw: 'Inzu z’Inkoko', fr: 'Logement & Poulaillers' } },
  { id: 'vaccination', labels: { en: 'Vaccination', lg: 'Okugema enkoko', nyn: 'Okugema enkoko', ttj: 'Okugema enkoko', sw: 'Chanjo ya Kuku', rw: 'Gukingira Inkoko', fr: 'Vaccination' } },
  { id: 'biosecurity', labels: { en: 'Biosecurity', lg: 'Okukuuma obuyonjo n’obulabe', nyn: 'Okutangira endwara aha faamu', ttj: 'Okutangira endwara aha faamu', sw: 'Usalama wa Kibaolojia', rw: 'Isuku n’Ubwirinzi', fr: 'Biosécurité' } },
  { id: 'poultry_health', labels: { en: 'Poultry health', lg: 'Obulamu bw’enkoko', nyn: 'Obuzima bw’enkoko', ttj: 'Obwomeezi bw’enkoko', sw: 'Afya ya Kuku', rw: 'Ubuzima bw’Inkoko', fr: 'Santé avicole' } },
  { id: 'egg_production', labels: { en: 'Egg production', lg: 'Okubiika amagi', nyn: 'Okutega amagi', ttj: 'Okutega amahuli', sw: 'Uzalishaji wa Mayai', rw: 'Umusaruro w’Amagi', fr: 'Production d’œufs' } },
  { id: 'broiler_production', labels: { en: 'Broiler production', lg: 'Okulunda enkoko z’ennyama', nyn: 'Okuriisa enkoko z’enyama', ttj: 'Okulinda enkoko z’enyama', sw: 'Ufugaji wa Kuku wa Nyama', rw: 'Ubworozi bw’Inkoko z’Inyama', fr: 'Poulets de chair' } },
  { id: 'farm_management', labels: { en: 'Farm management', lg: 'Okuddukanya faamu', nyn: 'Okutebeekanisa faamu', ttj: 'Okuddukanya faamu', sw: 'Usimamizi wa Shamba', rw: 'Imicungire y’Ubworozi', fr: 'Gestion d’élevage' } },
  { id: 'market_preparation', labels: { en: 'Market preparation', lg: 'Okuteekateeka akatale', nyn: 'Okutebeekanisa akatale', ttj: 'Okutekaniza akatale', sw: 'Maandalizi ya Soko', rw: 'Gutegura Isoko', fr: 'Préparation au marché' } },
  { id: 'record_keeping', labels: { en: 'Record keeping', lg: 'Okukwata ebiwandiiko', nyn: 'Okubika ebihandiikirwe', ttj: 'Okubika ebihandiiko', sw: 'Utunzaji wa Kumbukumbu', rw: 'Kwandika Amakuru', fr: 'Tenue des registres' } },
];

export interface EducationalPack {
  id: string;
  topic: LocalVoiceTopic;
  keywords: string[];
  titles: Partial<Record<Language, string>>;
  summaries: Partial<Record<Language, string>>;
  guidance: Partial<Record<Language, string>>;
  referenceSource: string;
}

export const EDUCATIONAL_PACKS: EducationalPack[] = [
  {
    id: 'pack-feeding',
    topic: 'feeding',
    keywords: ['feed', 'nutrition', 'water', 'mash', 'starter', 'grower', 'layer', 'emmere', 'emere'],
    titles: {
      en: 'Balanced poultry feeding & clean water access',
      lg: 'Okuliisa enkoko emmere ey’ekigero n’amazzi amayonjo',
      nyn: 'Okuriisa enkoko emere ehikire n’amaizi marungi',
      ttj: 'Okuliisa enkoko ebyokulya ebihikire n’amaizi marungi',
    },
    summaries: {
      en: 'Match starter, grower, finisher, and layer rations to bird age and keep clean water available continuously.',
      lg: 'Kozesa emmere ya starter, grower, ne layer okusinziira ku myaka gy’enkoko n’okukuuma amazzi nga mayonjo.',
      nyn: 'Kozesa emere ya starter, grower, na layer kurugiirira aha myaka y’enkoko kandi orekye amaizi gari marungi.',
      ttj: 'Kozesa ebyokulya bya starter, grower, na layer kurugiirira aha myaka y’enkoko n’amaizi marungi.',
    },
    guidance: {
      en: 'Store feed dry off the floor on pallets, inspect feeders daily for mould, and flush water lines regularly.',
      lg: 'Tereka emmere ku mbaawo awatali kabugumu oba lubugumu, kebera buli lunaku oba terimu mbeera y’obukuku, era oyonze ebidomola by’amazzi.',
      nyn: 'Bika emere aha bibaaho otari aha ttaka, shwijuma buri izooba ngu etagira orufunjo, kandi oyeze ebikopo by’amaizi.',
      ttj: 'Bika ebyokulya aha mbaawo, kebera buli kiro ngu bitabamu obukuku, kandi oyeze ebikopo by’amaizi.',
    },
    referenceSource: 'MAAIF Uganda Poultry Husbandry Extension Notes',
  },
  {
    id: 'pack-brooding',
    topic: 'brooding',
    keywords: ['brood', 'chick', 'heat', 'lamp', 'temperature', 'litter', 'obwana'],
    titles: {
      en: 'First 14 days of chick brooding',
      lg: 'Ennaku 14 ezisooka mu kubikka obwana bw’enkoko',
      nyn: 'Ebiro 14 eby’okubanza omu kukuuma obwana bw’enkoko',
      ttj: 'Ebiro 14 eby’okubanza omu kulinda obwana bw’enkoko',
    },
    summaries: {
      en: 'Prepare clean dry litter, pre-warm the brooder before chick arrival, and watch chick distribution rather than relying on heat alone.',
      lg: 'Tegeka obukuta obukalu obuyonjo, bugumya ekifo nga obwana tebunatuuka, era weekenneenye engeri gye busasaanira mu kifo.',
      nyn: 'Tekanisa ebyarire bikaru kandi biyonjo, tagatsa omwanya obwana butakaizire, kandi oreebe oku burikweshushaniramu.',
      ttj: 'Tekaniza ebyarire bikaru, tagatsa omwanya obwana butakaizire, kandi orore oku burikweherekaho.',
    },
    guidance: {
      en: 'If chicks huddle directly under the heat source they may be cold; if pressed to the edges away from heat they may be too hot.',
      lg: 'Obwana bwe bwekuuma wamu wansi w’ekibugumya buba buwulira obunnyogovu; bwe buddukira ku mabbali obugumu buba bungi nnyo.',
      nyn: 'Obwana bwaba bweteraniire ahansi y’omuriro buba nibuhurira obufuka; bwaba bwahunga aha nkungu obwoki buba bungi.',
      ttj: 'Obwana bwaba bweteraniire ahansi y’omuriro buba buhurira empeho; bwaba bwahunga aha nkungu obwoki buba bungi.',
    },
    referenceSource: 'East Africa Smallholder Brooding Guide',
  },
  {
    id: 'pack-biosecurity-vax',
    topic: 'biosecurity',
    keywords: ['biosecurity', 'vaccine', 'vaccination', 'footbath', 'newcastle', 'gumboro', 'disease', 'okugema'],
    titles: {
      en: 'Biosecurity & scheduled vaccination discipline',
      lg: 'Okukuuma obuyonjo bwa faamu n’enteekateeka y’okugema',
      nyn: 'Okutangira endwara aha faamu n’okugema omu bwire',
      ttj: 'Okutangira endwara aha faamu n’okugema omu bwire',
    },
    summaries: {
      en: 'Restrict non-essential visitors, maintain working footbaths, isolate new birds, and verify cold-chain vaccination schedules with a vet.',
      lg: 'Fuga abagenyi abayingira ku faamu, kuuma ebidiba by’ebigere nga birimu eddagala, yawula enkoko empya, era okwatagane n’omusawo ku kugema.',
      nyn: 'Lema abagyenzi abarikutaaha aha faamu, bika ekidiba ky’ebigyere kirimu omubazi, baganisa enkoko nsya, kandi obuuze omushaho aha kugema.',
      ttj: 'Lema abagenyi abarikutaaha aha faamu, bika ekidiba ky’ebigyere kirimu omubazi, baganisa enkoko empya, kandi obuuze omusawo aha kugema.',
    },
    guidance: {
      en: 'Never vaccinate visibly sick birds without veterinary guidance and always keep vaccine batch dates in your health log.',
      lg: 'Togema enkoko ezirabika nga zirwadde awatali magezi ga musawo w’ebisolo era wandiika ennaku z’okugema mu bitabo.',
      nyn: 'Otajema enkoko ezirikureebeka nk’ezirwaire otaine buhabuzi bw’omushaho, kandi handika ebiro by’okugema omu kitabo.',
      ttj: 'Otajema enkoko ezirukuzooka nk’ezirwaire otaine buhabuzi bw’omusawo, kandi handika ebiro by’okugema omu kitabo.',
    },
    referenceSource: 'District Veterinary Extension Checklist',
  },
  {
    id: 'pack-housing-eggs-records',
    topic: 'egg_production',
    keywords: ['egg', 'nest', 'laying', 'housing', 'ventilation', 'broiler', 'market', 'record', 'ledger', 'amagi', 'amahuli'],
    titles: {
      en: 'Ventilation, clean egg collection & farm accountability',
      lg: 'Empewo ennungi, okukungula amagi amayonjo n’okuwandiika ebitabo',
      nyn: 'Omwika murungi, okusorooza amagi marungi n’okubika ebihandiikirwe',
      ttj: 'Empeho nungi, okusorooza amahuli marungi n’okubika ebihandiiko',
    },
    summaries: {
      en: 'Collect eggs 3+ times daily into clean trays, verify house ventilation, and reconcile counts against flock records before market dispatch.',
      lg: 'Kungula amagi emirundi 3 oba okusingawo buli lunaku, kebera empewo mu nju y’enkoko, era ogeregere emiwendo mu kitabo ky’amagi.',
      nyn: 'Sorooza amagi emirundi 3 ninga okukiraho buri izooba, shwijuma omwika omu nju y’enkoko, kandi oshoboorore emibaro omu kitabo.',
      ttj: 'Sorooza amahuli emirundi 3 oba okukiraho buli kiro, kebera empeho omu nju y’enkoko, kandi ogereze emibaro omu kitabo.',
    },
    guidance: {
      en: 'Consistent daily records for feed, mortality, egg grades, and buyer dispatches strengthen farm profitability and buyer trust.',
      lg: 'Okuwandiika buli lunaku ku mmere, obulamu bw’enkoko, n’amagi kigatta obwesige eri abaguzi n’ebitongore by’ensimbi.',
      nyn: 'Okuhandika buri izooba aha mere, obuzima bw’enkoko, n’amagi nikwongyera okwesigwa aha baguzi n’ebitongore.',
      ttj: 'Okuhandika buli kiro aha byokulya, obwomeezi bw’enkoko, n’amahuli nikwongera okwesigwa aha baguzi n’ebitongore.',
    },
    referenceSource: 'FLOCKORA Producer Accountability Standard',
  },
  {
    id: 'pack-broiler-market',
    topic: 'broiler_production',
    keywords: ['broiler', 'meat', 'weight', 'market', 'slaughter', 'transport', 'crates', 'akatale'],
    titles: {
      en: 'Broiler growth tracking & market readiness',
      lg: 'Okupima obuzito bw’enkoko z’ennyama n’okuteekateeka akatale',
      nyn: 'Okupima oburemeezi bw’enkoko z’enyama n’okutebeekanisa akatale',
      ttj: 'Okupima oburemezi bw’enkoko z’enyama n’okutekaniza akatale',
    },
    summaries: {
      en: 'Track weekly sample weights, observe withdrawal periods before market sale, and coordinate clean ventilated transport crates.',
      lg: 'Pima obuzito buli wiiki, gonderera ennaku z’eddagala nga tonnatunda, era kozesa obukeesi obuyonjo mu kutambuza enkoko.',
      nyn: 'Pima oburemeezi buri wiiki, kurata ebiro by’omubazi otakaguzire, kandi okozese ebikwesero biyonjo omu kutwara enkoko.',
      ttj: 'Pima oburemezi buli wiiki, hondera ebiro by’omubazi otakaguzire, kandi okozese ebikwesero biyonjo omu kutwara enkoko.',
    },
    guidance: {
      en: 'Never market birds during an active medication withdrawal window; record target delivery weights and buyer confirmations.',
      lg: 'Totunda nkoko nga ennaku z’eddagala tezinaggwaako; wandiika obuzito n’okukakasa kw’omuguzi.',
      nyn: 'Otaguza enkoko ebiro by’omubazi bitakahweireho; handika oburemeezi n’okuhamya kw’omuguzi.',
      ttj: 'Otaguza enkoko ebiro by’omubazi bitakahweireho; handika oburemezi n’okuhamya kw’omuguzi.',
    },
    referenceSource: 'Poultry Value Chain Market Preparation Guide',
  },
];

export type HerbalReviewStatus =
  | 'submitted'
  | 'awaiting_review'
  | 'identification_assessed'
  | 'evidence_reviewed'
  | 'safety_review_completed'
  | 'approved_for_educational_publication'
  | 'restricted'
  | 'withdrawn';

export interface HerbalReferenceRecord {
  id: string;
  commonName: string;
  scientificName: string;
  localNames: Partial<Record<Language, string>>;
  plantPartsUsed: string[];
  traditionalReportedUses: Partial<Record<Language, string>>;
  availableResearch: Partial<Record<Language, string>>;
  evidenceLimitations: Partial<Record<Language, string>>;
  safetyInformation: Partial<Record<Language, string>>;
  veterinaryGuidance: Partial<Record<Language, string>>;
  references: string[];
  contributor: string;
  reviewStatus: HerbalReviewStatus;
  keywords: string[];
}

export const HERBAL_REPOSITORY_SEED: HerbalReferenceRecord[] = [
  {
    id: 'herb-aloe-vera',
    commonName: 'Aloe vera / Kigaji',
    scientificName: 'Aloe barbadensis miller',
    localNames: { en: 'Aloe vera', lg: 'Kigaji', nyn: 'Rukaka / Kigaji', ttj: 'Rukaka' },
    plantPartsUsed: ['Fresh leaf gel'],
    traditionalReportedUses: {
      en: 'Traditionally reported by smallholder keepers as a supportive drinking-water botanical during general flock stress.',
      lg: 'Abalunzi abamu bagamba nti bakozesa amazzi g’Ekigaji mu kunywa kw’enkoko ng’obuyambi obwa bulijjo.',
      nyn: 'Abariisa abamwe nibagira ngu bakozesa amaizi g’Ekigaji omu kunywa kw’enkoko nk’obuhwezi bwa buriijo.',
      ttj: 'Abaliisa abamwe nibagamba ngu bakozesa amaizi g’Ekigaji omu kunywa kw’enkoko nk’obukonyezi bwa buliijo.',
    },
    availableResearch: {
      en: 'Published poultry nutrition trials examine aloe leaf extracts for gut-flora and mild immunomodulatory indicators with mixed dosage protocols.',
      lg: 'Okunoonyereza okulaga ebirimu mu Kigaji kutunuulira eby’omu lubuto n’obulamu, naye emiwendo gy’okukozesa gikyawukana.',
      nyn: 'Okucondooza aha Kigaji nikureeba aha by’omunda n’amaani g’omubiri, kwonka emipimo ehindukana.',
      ttj: 'Okucwera amakuru aha Kigaji nikurora aha by’omunda n’amaani g’omubiri, baitu emipimo ekyahindukana.',
    },
    evidenceLimitations: {
      en: 'Plant identification does not prove treatment efficacy. Formulations vary widely by leaf age, extraction, and water dilution.',
      lg: 'Okutegeera ekimera tekitegeeza nti kigumya okuwonya. Enkozesa eyawukana okusinziira ku bukulu bw’olukoola n’okutabula.',
      nyn: 'Okumanya ekimera tikirikuhamya okutamba. Oku kirikutaburwa n’emyaka y’amababi bihindukana munonga.',
      ttj: 'Okumanya ekimera tikirukuhamya okutamba. Oku kirukutaburwa n’emyaka y’amababi bihindukana muno.',
    },
    safetyInformation: {
      en: 'Use only verified Aloe barbadensis (do not confuse with toxic lookalikes); excessive latex sap can irritate the digestive tract.',
      lg: 'Kozesa Kigaji ekituufu kyokka; amasanda amangi gayinza okulumya olubuto lw’enkoko.',
      nyn: 'Kozesa Rukaka ehikire kusha; amazi maingi g’ekibabi nigabaasa kuhutaza omunda.',
      ttj: 'Kozesa Rukaka ehikire kyonka; amazi maingi g’ekibabi nigasobora kuhutaza omunda.',
    },
    veterinaryGuidance: {
      en: 'Does not replace vaccination or veterinary diagnosis for coccidiosis, Newcastle disease, or acute flock mortality.',
      lg: 'Tekiddira kugema oba okukeberebwa omusawo w’ebisolo mu ndwadde nga Newcastle oba coccidiosis.',
      nyn: 'Tikirikudira okugema ninga okushwijumwa omushaho w’amatungo omu ndwara nk’oruhuga ninga coccidiosis.',
      ttj: 'Tikirukudira okugema oba okukeberebwa omusawo w’ebisoro omu ndwara nk’oruhuga oba coccidiosis.',
    },
    references: [
      'Uganda National Chemotherapeutics Research Institute (UNCRI) Botanical Monograph Notes',
      'Peer-reviewed poultry phytogenic supplementation reviews (2020–2024)',
    ],
    contributor: 'Nakato Herbal Collective',
    reviewStatus: 'approved_for_educational_publication',
    keywords: ['aloe', 'kigaji', 'rukaka', 'water', 'stress', 'herbal', 'gut'],
  },
  {
    id: 'herb-moringa',
    commonName: 'Moringa',
    scientificName: 'Moringa oleifera',
    localNames: { en: 'Moringa', lg: 'Moringa', nyn: 'Moringa', ttj: 'Moringa' },
    plantPartsUsed: ['Dried leaf meal'],
    traditionalReportedUses: {
      en: 'Traditionally mixed in small proportions into poultry mash as a supplementary green leaf protein and micronutrient source.',
      lg: 'Amakoola ga Moringa amakalu gatabulwa mu bungi obutono mu mmere y’enkoko okwongera ku biriisa.',
      nyn: 'Amababi ga Moringa gomire gataburwa omu kigero kikye omu mere y’enkoko okwongyera ebiriisa.',
      ttj: 'Amababi ga Moringa gomire gataburwa omu kigero kikye omu byokulya by’enkoko okwongera ebiriisa.',
    },
    availableResearch: {
      en: 'Nutritional trials report high crude protein and carotenoids in dried Moringa leaf meal; optimal inclusion rates depend on bird age and diet balance.',
      lg: 'Okunoonyereza kulaga nti Moringa erimu protein ne vitamins, naye ekigero ekigattibwamu kisinziira ku myaka gy’enkoko.',
      nyn: 'Okucondooza nikworeka ngu Moringa eine protein n’ebiriisa, kwonka ekigero kihindukana n’emyaka y’enkoko.',
      ttj: 'Okucwera amakuru nikwoleka ngu Moringa eine protein n’ebiriisa, baitu ekigero kihindukana n’emyaka y’enkoko.',
    },
    evidenceLimitations: {
      en: 'Nutritional support only — not a disease cure. High inclusion (>5–10%) can reduce feed digestibility in young chicks.',
      lg: 'Biriisa byokka — si ddagala liwonya ndwadde. Okutabulamu ennyo kiyinza okukalubiriza obwana okumenya emmere.',
      nyn: 'N’ebiriisa kusha — ti mubazi gw’okutamba endwara. Okuteekamu maingi nikubaasa kugumya okunywanyisa emere omu bwana.',
      ttj: 'N’ebiriisa kyonka — ti mubazi gw’okutamba endwara. Okutamu maingi nikusobora kugumya okunywanyisa ebyokulya omu bwana.',
    },
    safetyInformation: {
      en: 'Dry leaves cleanly in shade to prevent aflatoxin/mould contamination before grinding.',
      lg: 'Kaza amakoola mu kisiikirize awali obuyonjo okwewala obukuku (aflatoxin) nga tonnagasa.',
      nyn: 'Omisa amababi omu kibeho kiyonjo okwetantara orufunjo (aflatoxin) otakagashere.',
      ttj: 'Omisa amababi omu kibeho kiyonjo okwetantara obukuku (aflatoxin) otakagasere.',
    },
    veterinaryGuidance: {
      en: 'Consult a poultry nutritionist or veterinarian before altering starter rations for commercial flocks.',
      lg: 'Webuuze ku musawo oba omukugu w’emmere y’enkoko nga tonnakyusa mmere y’obwana.',
      nyn: 'Buuza omushaho ninga omukugu w’emere y’enkoko otakahindwire emere y’obwana.',
      ttj: 'Buuza omusawo oba omukugu w’ebyokulya by’enkoko otakahindwire ebyokulya by’obwana.',
    },
    references: ['Makerere University Animal Science Phytogenic Leaf Meal Studies'],
    contributor: 'Prof. Samuel Okello (Botanical Panel)',
    reviewStatus: 'approved_for_educational_publication',
    keywords: ['moringa', 'feed', 'nutrition', 'leaf', 'protein', 'herbal'],
  },
  {
    id: 'herb-unapproved-sample',
    commonName: 'Unreviewed Field Bark Sample',
    scientificName: 'Pending botanical verification',
    localNames: { en: 'Pending botanical ID' },
    plantPartsUsed: ['Bark (unverified)'],
    traditionalReportedUses: { en: 'Submitted field claim awaiting botanical and safety assessment.' },
    availableResearch: { en: 'None verified yet.' },
    evidenceLimitations: { en: 'Unverified submission — excluded from LocalVoice farmer retrieval.' },
    safetyInformation: { en: 'Safety review not completed.' },
    veterinaryGuidance: { en: 'Do not use without veterinary review.' },
    references: [],
    contributor: 'Field submission',
    reviewStatus: 'awaiting_review',
    keywords: ['unapproved', 'bark', 'pending'],
  },
];

export function getApprovedHerbalReferences(): HerbalReferenceRecord[] {
  return HERBAL_REPOSITORY_SEED.filter(
    (item) => item.reviewStatus === 'approved_for_educational_publication',
  );
}
